// Site base path ("/" or "/repo-name/"), always with a trailing slash. Kept in a plain module
// because import.meta inside .astro pages with getStaticPaths breaks the Vite build.
const raw = import.meta.env.BASE_URL || "/";
export const BASE = raw.endsWith("/") ? raw : raw + "/";
