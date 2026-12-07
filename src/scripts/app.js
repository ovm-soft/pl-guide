// Page controller: search, filter chips (topic, type, year, language), masonry grid, URL state.
import posts from "../data/index.json";
import meta from "../data/meta.json";
import site from "../../config/site.json";
import { t, uiLang, uiLangs, setUiLang } from "../i18n.js";
import { el, debounce, registerKeys, registerTopicNames, topicLabel, colorFor, OTHER } from "./util.js";
import { createMasonry } from "./masonry.js";
import { createPanel } from "./panel.js";
import { createSearch } from "./search.js";

const app = document.getElementById("app");
const base = (app.dataset.base || "/").replace(/\/?$/, "/");
const langInfo = new Map(meta.languages.map((l) => [l.code, l]));
registerTopicNames(meta.topics, uiLang);
registerKeys([...meta.topics.map((x) => x.name), ...meta.years.map(String)]);

// ---- filter groups: each one is a row of chips; chips inside a row are OR, rows are AND ----
const KINDS = ["i", "v", "c", "t"];
const kindName = { i: t("photo"), v: t("video"), c: t("gallery"), t: t("text") };
const GROUPS = [
  { id: "lang", single: true, label: t("postLanguage"), values: () => meta.languages.map((l) => l.code), of: (p) => p.L, name: (v) => langInfo.get(v)?.name || v, flag: (v) => langInfo.get(v)?.flag },
  { id: "topic", label: t("topic"), values: () => meta.topics.map((x) => x.name || OTHER).sort((a, b) => (a === OTHER) - (b === OTHER)), of: (p) => (p.c.length ? p.c : [OTHER]), name: (v) => (v === OTHER ? t("other") : topicLabel(v)), color: (v) => colorFor(v) },
  { id: "type", label: t("type"), values: () => KINDS, of: (p) => [p.m || "t"], name: (v) => kindName[v] },
  { id: "year", label: t("year"), values: () => meta.years.map(String), of: (p) => [String(p.y)], name: (v) => v },
];

const params = new URLSearchParams(location.search);
const state = { q: params.get("q") || "", ids: null, sel: {} };
for (const g of GROUPS) {
  const valid = new Set(g.values());
  state.sel[g.id] = new Set(params.getAll(g.id).filter((v) => valid.has(v)).slice(0, g.single ? 1 : undefined));
}

function syncUrl() {
  const u = new URLSearchParams();
  if (state.q) u.set("q", state.q);
  for (const g of GROUPS) for (const v of state.sel[g.id]) u.append(g.id, v);
  const qs = u.toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
}

// ---- layout ---------------------------------------------------------------
const input = el("input", { type: "search", id: "q", placeholder: t("search"), "aria-label": t("search"), autocomplete: "off", value: state.q });
const count = el("span", { class: "count", "aria-live": "polite" });
const filters = el("div", { class: "filters", id: "filters" });
// on phones the chip rows are folded away behind this button
const toggle = el("button", { type: "button", class: "ftoggle", "aria-controls": "filters", "aria-expanded": "false" });
const setOpen = (open) => {
  header.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
  if (!open) vGrid.scrollTop = 0;
};
toggle.addEventListener("click", () => setOpen(!header.classList.contains("open")));
const title = site.titles?.[uiLang] || site.title;
document.title = title;
const uiSelect = el("select", { class: "uilang", id: "uilang", "aria-label": t("uiLanguage"), title: t("uiLanguage") }, Object.entries(uiLangs).map(([code, name]) => el("option", { value: code, text: name })));
const THEMES = ["auto", "light", "dark", "sepia", "ocean", "forest"];
const themeNow = () => { try { return localStorage.getItem("theme") || site.defaultTheme || "auto"; } catch { return "auto"; } };
const themeSelect = el("select", { class: "uilang", id: "theme", "aria-label": t("theme"), title: t("theme") }, THEMES.map((n) => el("option", { value: n, text: t("theme" + n[0].toUpperCase() + n.slice(1)) })));
themeSelect.value = THEMES.includes(themeNow()) ? themeNow() : "auto";
themeSelect.addEventListener("change", () => {
  const v = themeSelect.value;
  if (v === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
  try { localStorage.setItem("theme", v); } catch { /* storage blocked: lasts until reload */ }
});
uiSelect.value = uiLang;
uiSelect.addEventListener("change", () => setUiLang(uiSelect.value));
const updated = meta.generatedAt ? new Date(meta.generatedAt).toLocaleDateString(uiLang) : "";
const header = el(
  "header",
  { class: "top" },
  el("div", { class: "brand" }, el("div", { class: "btext" }, el("h1", { text: title }), el("div", { class: "prefs" }, uiSelect, themeSelect, el("span", { class: "upd", text: `${meta.total} · ${t("updated")} ${updated}` }))) ),
  el("div", { class: "tools" }, el("div", { class: "search" }, input, toggle, count), filters)
);
const vGrid = el("div", { class: "view" });
const panelEl = el("aside", { class: "panel-wrap" });
const stage = el("main", { class: "stage" }, vGrid, panelEl);
app.replaceChildren(header, stage);

if (!posts.length) {
  stage.replaceChildren(el("p", { class: "empty", text: "No posts yet. Run `npm run first-run` (or `npm run demo` for sample data)." }));
  throw new Error("no data");
}

const panel = createPanel(panelEl, { base, t, langInfo });
const currentLang = () => [...state.sel.lang][0] || "";
const masonry = createMasonry(vGrid, { base, t, langInfo, onSelect: (p) => panel.show(p, currentLang()) });
const search = createSearch({ base, posts });

// ---- filtering ----------------------------------------------------------------
const searchOk = (p) => !state.ids || state.ids.has(p.id);
const groupOk = (g, p) => {
  const s = state.sel[g.id];
  return s.size === 0 || g.of(p).some((v) => s.has(v));
};
const matches = (p, skip) => searchOk(p) && GROUPS.every((g) => g === skip || groupOk(g, p));
const anyFilter = () => state.q || GROUPS.some((g) => state.sel[g.id].size);

function buildFilters() {
  const scroll = el("div", { class: "fscroll" });
  filters.replaceChildren(scroll);
  for (const g of GROUPS) {
    // counts reflect all other filters, so a chip never promises posts that are filtered out elsewhere
    const counts = new Map();
    for (const p of posts) if (matches(p, g)) for (const v of new Set(g.of(p))) counts.set(v, (counts.get(v) || 0) + 1);
    const sel = state.sel[g.id];
    const row = el("div", { class: "frow", role: "group", "aria-label": g.label }, el("span", { class: "flabel", text: g.label }));
    if (g.single) {
      // one value at a time: a dropdown instead of chips
      const dd = el("select", { class: "langsel", "aria-label": g.label },
        el("option", { value: "", text: t("allLanguages") }),
        g.values().filter((v) => counts.get(v) || sel.has(v)).map((v) => el("option", { value: v, text: `${g.flag(v) || ""} ${g.name(v)} (${counts.get(v) || 0})` }))
      );
      dd.value = [...sel][0] || "";
      dd.addEventListener("change", () => (sel.clear(), dd.value && sel.add(dd.value), refresh()));
      row.append(dd);
      scroll.append(row);
      continue;
    }
    const chips = el("div", { class: "fchips" });
    chips.append(
      el("button", { type: "button", class: "chip" + (sel.size ? "" : " on"), "aria-pressed": String(!sel.size), onclick: () => (sel.clear(), refresh()) }, el("span", { text: t("all") }))
    );
    for (const v of g.values()) {
      const n = counts.get(v) || 0;
      const on = sel.has(v);
      if (!n && !on) continue;
      chips.append(
        el(
          "button",
          { type: "button", class: "chip" + (on ? " on" : "") + (n ? "" : " zero"), "aria-pressed": String(on), title: g.name(v), onclick: () => {
              if (!on) sel.add(v);
              else sel.delete(v);
              refresh();
            },
          },
          g.color ? el("i", { class: "dot", style: `background:${g.color(v)}` }) : null,
          g.flag ? el("span", { class: "flag", text: g.flag(v) }) : null,
          el("span", { class: "label", text: g.id === "lang" ? v.toUpperCase() : g.name(v) }),
          el("span", { class: "n", text: String(n) })
        )
      );
    }
    row.append(chips);
    scroll.append(row);
  }
  if (anyFilter()) scroll.append(el("button", { type: "button", class: "clearall", onclick: clearAll, text: "× " + t("clearAll") }));
  // phones: closes the filter sheet and shows what was found
  filters.append(el("button", { type: "button", class: "showres", onclick: () => setOpen(false), text: t("showResults", { n: posts.filter((p) => matches(p)).length }) }));
}

function clearAll() {
  for (const g of GROUPS) state.sel[g.id].clear();
  input.value = "";
  state.q = "";
  state.ids = null;
  refresh();
}

function refresh() {
  const list = posts.filter((p) => matches(p));
  const active = GROUPS.reduce((n, g) => n + state.sel[g.id].size, 0);
  toggle.textContent = t("filters") + (active ? ` (${active})` : "");
  toggle.classList.toggle("on", active > 0);
  count.textContent = anyFilter() ? t("results", { n: list.length, total: posts.length }) : "";
  buildFilters();
  masonry.render(list, currentLang());
  syncUrl();
}

let searchToken = 0;
input.addEventListener(
  "input",
  debounce(async () => {
    const token = ++searchToken;
    state.q = input.value.trim();
    const ids = await search.query(state.q);
    if (token !== searchToken) return;
    state.ids = ids;
    refresh();
  }, 200)
);
addEventListener("keydown", (e) => e.key === "Escape" && panel.hide());

(async () => {
  if (state.q) state.ids = await search.query(state.q);
  refresh();
})();
