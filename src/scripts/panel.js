// Side panel with a preview of the selected post: thumbnail, text, language versions, links.
import { el } from "./util.js";

export function createPanel(host, { base, t, langInfo }) {
  host.classList.add("panel");
  host.setAttribute("aria-hidden", "true");

  function hide() {
    host.classList.remove("open");
    host.setAttribute("aria-hidden", "true");
    host.replaceChildren();
  }

  function langChip(code, url, current) {
    const info = langInfo.get(code) || { flag: "🏳️", name: code };
    return el("a", { class: "lang" + (current ? " orig" : ""), href: url, target: "_blank", rel: "noopener", title: info.name }, info.flag, el("span", { text: code.toUpperCase() }));
  }

  function show(p) {
    host.replaceChildren();
    const detailsUrl = `${base}post/${p.id}/`;

    const close = el("button", { type: "button", class: "close", "aria-label": t("close"), onclick: hide, text: "×" });
    const media = p.th ? el("img", { class: "hero", src: base + p.th, alt: "" }) : null;

    const langs = el("div", { class: "langs", "aria-label": t("translations") }, langChip(p.l, p.u, true), p.tr.map(([code, url]) => langChip(code, url, false)));

    const parts = p.p.length
      ? el(
          "div",
          { class: "parts" },
          el("h3", { text: t("threadParts") }),
          p.p.map((x) => el("a", { class: "part", href: x.u, target: "_blank", rel: "noopener" }, x.th ? el("img", { src: base + x.th, alt: "", loading: "lazy" }) : null, el("span", { text: x.t })))
        )
      : null;

    host.append(
      ...[close, media].filter(Boolean),
      el("div", { class: "body" }, el("p", { class: "meta", text: `${p.d}${p.c.length ? " · " + p.c.join(", ") : ""}` }), el("h2", { text: p.t }), p.x && p.x !== p.t ? el("p", { class: "excerpt", text: p.x }) : null, langs, parts, el("div", { class: "actions" }, el("a", { class: "btn primary", href: p.u, target: "_blank", rel: "noopener", text: t(p.mo ? "readMore" : "openThreads") }), el("a", { class: "btn", href: detailsUrl, text: t("details") })))
    );
    host.classList.add("open");
    host.setAttribute("aria-hidden", "false");
    host.scrollTop = 0;
  }

  return { show, hide, isOpen: () => host.classList.contains("open") };
}
