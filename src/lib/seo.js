// Addresses and SEO helpers shared by the pages. Every language has its own address:
//   home:  /  (site language), /en/, /uk/ ...        post: /post/<id>/ (post language), /post/<id>/<lang>/ (translations)
import { BASE } from "../base.js";
import { uiPath } from "../i18n.js";

export const homePath = (ui) => BASE + uiPath(ui);
export const postPath = (post, lang) => BASE + "post/" + post.id + "/" + (!lang || lang === post.versions[0].lang ? "" : lang + "/");
/** Absolute address; empty when the site address (SITE_URL) is not known, e.g. while developing locally. */
export const abs = (site, path) => (site ? new URL(path, site).href : "");
