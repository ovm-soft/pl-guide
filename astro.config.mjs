import { defineConfig } from "astro/config";

// On GitHub Pages the site lives under /<repo-name>/ unless you use a custom
// domain or a <user>.github.io repository. The deploy workflow sets these two
// variables automatically; locally you can leave them unset.
const base = process.env.BASE_PATH || "/";
const site = process.env.SITE_URL || undefined;

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  build: { format: "directory" },
});
