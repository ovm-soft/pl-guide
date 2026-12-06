// sitemap.xml: every page with its language alternates. Needs the site address (SITE_URL), otherwise it is empty.
import posts from "../data/posts.json";
import { uiLangs } from "../i18n.js";
import { homePath, postPath } from "../lib/seo.js";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function GET({ site }) {
  const head = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';
  if (!site) return new Response(head + "</urlset>\n", { headers: { "Content-Type": "application/xml" } });
  const A = (p) => esc(new URL(p, site).href);
  const entry = (loc, alts, lastmod) =>
    `  <url>\n    <loc>${A(loc)}</loc>\n${lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ""}${alts.map((a) => `    <xhtml:link rel="alternate" hreflang="${a.lang}" href="${A(a.path)}"/>`).join("\n")}\n  </url>\n`;
  let xml = head;
  const homes = Object.keys(uiLangs).map((c) => ({ lang: c, path: homePath(c) }));
  for (const h of homes) xml += entry(h.path, homes);
  for (const p of posts) {
    const alts = p.versions.map((v) => ({ lang: v.lang, path: postPath(p, v.lang) }));
    for (const a of alts) xml += entry(a.path, alts, p.date);
  }
  return new Response(xml + "</urlset>\n", { headers: { "Content-Type": "application/xml" } });
}
