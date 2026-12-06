// Search = Pagefind (built after "astro build", indexes the published excerpts of every post page,
// including translations) + a simple in-memory fallback so it also works in "astro dev".
import { norm } from "./util.js";

export function createSearch({ base, posts }) {
  let pagefind; // undefined = not tried yet, null = unavailable

  async function loadPagefind() {
    if (pagefind !== undefined) return pagefind;
    try {
      pagefind = await import(/* @vite-ignore */ `${base}pagefind/pagefind.js`);
      await pagefind.options?.({ basePath: `${base}pagefind/` });
    } catch {
      pagefind = null;
    }
    return pagefind;
  }

  const idFromUrl = (url) => /\/post\/([^/]+)\/?/.exec(url)?.[1];

  /** Returns a Set of matching post ids, or null for an empty query. */
  async function query(q) {
    const text = q.trim();
    if (!text) return null;
    const ids = new Set();

    // 1) simple substring match on titles/snippets/translations (also finds word parts)
    const words = norm(text).split(/\s+/).filter(Boolean);
    for (const p of posts) if (words.every((w) => p.s.includes(w) || norm(p.t).includes(w))) ids.add(p.id);

    // 2) full text through Pagefind (stemming, whole posts, all translations)
    const pf = await loadPagefind();
    if (pf) {
      try {
        const res = await pf.search(text);
        const first = res.results.slice(0, 600);
        const data = await Promise.all(first.map((r) => r.data()));
        for (const d of data) {
          const id = idFromUrl(d.url);
          if (id) ids.add(id);
        }
      } catch {
        /* keep the fallback result */
      }
    }
    return ids;
  }

  return { query };
}
