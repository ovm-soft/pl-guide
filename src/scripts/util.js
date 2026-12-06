export const OTHER = "__other__";

// Category names in the interface language (config/categories.json > names)
let TOPIC_NAMES = new Map();
export function registerTopicNames(topics, lang) {
  TOPIC_NAMES = new Map(topics.filter((x) => x.names).map((x) => [x.name, x.names[lang] || x.name]));
}
export const topicLabel = (name) => TOPIC_NAMES.get(name) || name;

/** Lowercase without accents (Polish ł included). Must match scripts/lib/lang.mjs. */
export function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Ten clearly different colours (Tableau 10) + two more. "Other" is grey.
const PALETTE = ["#4e79a7", "#f28e2b", "#e15759", "#76b7b2", "#59a14f", "#edc948", "#b07aa1", "#9c755f", "#17becf", "#7f7fd8", "#bcbd22", "#e377c2"];
const assigned = new Map();

/** Give the first keys (topics by size, then years) their own colours so neighbours never look alike. */
export function registerKeys(keys) {
  for (const k of keys) if (k && k !== OTHER && !assigned.has(String(k))) assigned.set(String(k), assigned.size);
}

export const colorFor = (key) => {
  if (key === OTHER || key === "") return "#8a8f98";
  const i = assigned.get(String(key));
  return PALETTE[(i ?? hash(String(key))) % PALETTE.length];
};

/** Tiny DOM helper: el("div", { class: "x", onclick: fn }, child, "text") */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "text") node.textContent = v;
    else if (k === "class") node.className = v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c != null) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}

export function debounce(fn, ms) {
  let id;
  return (...a) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...a), ms);
  };
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** An SVG <pattern> that paints a thumbnail into a circle (fill: url(#id)). */
export function ensurePattern(defs, id, href) {
  if (defs.querySelector("#" + CSS.escape(id))) return;
  const pat = document.createElementNS(SVG_NS, "pattern");
  pat.setAttribute("id", id);
  pat.setAttribute("width", "1");
  pat.setAttribute("height", "1");
  pat.setAttribute("patternContentUnits", "objectBoundingBox");
  const img = document.createElementNS(SVG_NS, "image");
  img.setAttribute("href", href);
  img.setAttribute("width", "1");
  img.setAttribute("height", "1");
  img.setAttribute("preserveAspectRatio", "xMidYMid slice");
  pat.append(img);
  defs.append(pat);
}

export const trunc = (s, n) => (s.length > n ? s.slice(0, Math.max(0, n - 1)).trimEnd() + "…" : s);
