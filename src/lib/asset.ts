// Files in /public must be addressed relative to the site's base path:
// "/" on Firebase Hosting and locally, "/AIT-Oscar/" on GitHub Pages.
const BASE = import.meta.env.BASE_URL;

export const asset = (file: string) => `${BASE}${file.replace(/^\//, "")}`;

export const SEAL = asset("seal.svg");

/** Router basename: the base path without its trailing slash ("" at the root). */
export const ROUTER_BASENAME = BASE.replace(/\/$/, "");
