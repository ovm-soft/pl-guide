// Side panel with a preview of the selected post: picture, excerpt in the chosen language, other languages, links.
import { el, topicLabel, colorFor, OTHER } from "./util.js";

export function createPanel(host, { base, t, langInfo }) {
  host.classList.add("panel");
  host.setAttribute("aria-hidden", "true");

  function hide() {
    host.classList.remove("open");
    host.setAttribute("aria-hidden", "true");
    host.replaceChildren();
  }

  function langChip(v, current) {
    const info = langInfo.get(v.l) || { flag: "🏳️", name: v.l };
    return el("a", { class: "lang" + (current ? " orig" : ""), href: v.u, target: "_blank", rel: "noopener", title: info.name }, info.flag, el("span", { text: v.l.toUpperCase() }));
  }

  /** p = post from index.json, lang = language chosen in the filter ("" = the post as written). */
  function show(p, lang = "") {
    host.replaceChildren();
    const v = p.V.find((x) => x.l === lang) || p.V[0];
    const th = v.th || p.th;
    // the excerpt starts with the title: show only what comes after it
    const lead = v.t.replace(/…$/, "");
    const rest = v.x.startsWith(lead) ? v.x.slice(lead.length).replace(/^[\s…]+/, "") : v.x;
    const detailsUrl = `${base}post/${p.id}/${v === p.V[0] ? "" : v.l + "/"}`;

    const close = el("button", { type: "button", class: "close", "aria-label": t("close"), onclick: hide, text: "×" });
    const media = th ? el("img", { class: "hero", src: base + th, alt: "" }) : null;
    const langs = el("div", { class: "langs", "aria-label": t("translations") }, p.V.map((x) => langChip(x, x === v)));

    host.append(
      ...[close, media].filter(Boolean),
      el(
        "div",
        { class: "body" },
        el("p", { class: "meta", text: p.d }),
        el("h2", { text: v.t }),
        // categories as coloured tags, like on the cards
        el("div", { class: "tags" }, (p.c.length ? p.c : [OTHER]).map((c) => el("span", { class: "tag" }, el("i", { class: "dot", style: `background:${colorFor(c)}` }), c === OTHER ? t("other") : topicLabel(c)))),
        rest && rest !== v.t ? el("p", { class: "excerpt", text: v.x.length > v.t.length && v.x.startsWith(lead) ? "…" + rest : rest }) : null,
        langs,
        el("div", { class: "actions" }, el("a", { class: "btn primary", href: v.u, target: "_blank", rel: "noopener", text: t(v.mo ? "readMore" : "openThreads") }), el("a", { class: "btn", href: detailsUrl, text: t("details") }))
      )
    );
    host.classList.add("open");
    host.setAttribute("aria-hidden", "false");
    host.scrollTop = 0;
  }

  return { show, hide, isOpen: () => host.classList.contains("open") };
}
