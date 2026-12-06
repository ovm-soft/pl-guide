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

  // search.json: per post the full text, normalised. Loaded on the first search.
  let words;
  async function loadWords() {
    if (words) return words;
    try {
      words = await (await fetch(`${base}search.json`)).json();
    } catch {
      words = {};
    }
    return words;
  }

  const idFromUrl = (url) => /\/post\/([^/]+)\/?/.exec(url)?.[1];

  /** Returns a Set of matching post ids, or null for an empty query. */
  async function query(q) {
    const text = q.trim();
    if (!text) return null;
    const ids = new Set();

    // 1) search over the full texts (public/search.json), titles and excerpts
    const wordList = await loadWords();
    // "quoted text" must occur as a phrase; the other words may appear anywhere (whole words or parts)
    const phrases = [...text.matchAll(/"([^"]+)"/g)].map((m) => norm(m[1]).replace(/\s+/g, " ").trim()).filter(Boolean);
    const parts = norm(text.replace(/"[^"]*"/g, " ")).split(/\s+/).filter(Boolean);
    for (const p of posts) {
      const hay = (wordList[p.id] || "") + " " + norm(p.t) + " " + norm(p.V.map((v) => v.x).join(" "));
      if (phrases.every((ph) => hay.includes(ph)) && parts.every((w) => hay.includes(w))) ids.add(p.id);
    }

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
