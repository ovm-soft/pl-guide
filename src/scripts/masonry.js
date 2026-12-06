// Masonry grid: every post is a card at its natural picture proportions, newest first.
// Cards are put into the shortest column. Long lists are added in batches while you scroll.
import { el, trunc, colorFor, topicLabel, OTHER } from "./util.js";

const BATCH = 90;
const MIN_COL = 210; // px, narrowest column
const GAP = 12;

export function createMasonry(host, { base, t, langInfo, onSelect }) {
  host.classList.add("masonry");
  const cols = el("div", { class: "cols" });
  const sentinel = el("div", { class: "sentinel", "aria-hidden": "true" });
  const empty = el("p", { class: "empty", text: t("noResults"), hidden: true });
  host.append(empty, cols, sentinel);

  let list = [];
  let lang = ""; // selected language ("" = the post as it was written)
  const versionOf = (p) => p.V.find((v) => v.l === lang) || p.V[0];
  let shown = 0;
  let colEls = [];
  let heights = [];
  let colW = 220;

  
  function card(p) {
    const v = versionOf(p);
    const topics = p.c.length ? p.c : [OTHER];
    const others = p.L.filter((l) => l !== v.l);
    const th = v.th || p.th;
    const ratio = v.th ? v.r : p.r;
    const media = th
      ? el("span", { class: "media", style: `aspect-ratio: 1 / ${ratio || 1}` }, el("img", { src: base + th, alt: "", loading: "lazy", decoding: "async" }), p.m === "v" ? el("i", { class: "badge play", text: "▶" }) : p.m === "c" ? el("i", { class: "badge multi", text: "❐" }) : null)
      : el("span", { class: "snippet", text: trunc(v.x || v.t, 190) }); // text post: the excerpt is the card
    const meta = el(
      "span",
      { class: "meta" },
      topics.slice(0, 2).map((topic) => el("span", { class: "tag" }, el("i", { class: "dot", style: `background:${colorFor(topic)}` }), el("span", { class: "tname", text: topic === OTHER ? t("other") : topicLabel(topic) }))),
      topics.length > 2 ? el("span", { class: "more", title: topics.slice(2).map(topicLabel).join(", "), text: "+" + (topics.length - 2) }) : null,
      el("span", { class: "date", text: p.d.slice(0, 10) }),
      others.length ? el("span", { class: "flags", title: others.map((l) => langInfo.get(l)?.name || l).join(", ") }, others.map((l) => el("b", { text: langInfo.get(l)?.flag || l }))) : null
    );
    return el("button", { type: "button", class: "mcard" + (th ? "" : " textcard"), title: v.t, onclick: () => onSelect(p) }, media, th ? el("span", { class: "cap", text: v.t }) : null, meta);
  }

  // rough card height (px) used to pick the shortest column; real heights follow from the layout
  const guess = (p) => {
    const v = versionOf(p);
    return v.th || p.th ? colW * ((v.th ? v.r : p.r) || 1) + 64 : 86 + Math.min(190, (v.x || v.t).length) * 0.62;
  };

  function layout() {
    const w = cols.clientWidth;
    const n = Math.max(2, Math.floor((w + GAP) / (MIN_COL + GAP)));
    colW = (w - GAP * (n - 1)) / n;
    if (n === colEls.length) return false;
    colEls = Array.from({ length: n }, () => el("div", { class: "col" }));
    heights = new Array(n).fill(0);
    cols.replaceChildren(...colEls);
    shown = 0;
    return true;
  }

  function more() {
    const next = list.slice(shown, shown + BATCH);
    for (const p of next) {
      let c = 0;
      for (let i = 1; i < heights.length; i++) if (heights[i] < heights[c]) c = i;
      colEls[c].append(card(p));
      heights[c] += guess(p) + GAP;
    }
    shown += next.length;
  }

  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && shown < list.length) more();
  }, { root: host, rootMargin: "900px 0px" });
  io.observe(sentinel);

  const ro = new ResizeObserver(() => {
    if (host.hidden || !host.clientWidth) return;
    if (layout()) while (shown < Math.min(list.length, BATCH)) more();
  });
  ro.observe(host);

  return {
    render(posts, selectedLang = "") {
      list = posts;
      lang = selectedLang;
      empty.hidden = posts.length > 0;
      colEls = [];
      layout();
      host.scrollTop = 0;
      more();
    },
  };
}
