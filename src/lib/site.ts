export const SITE_NAME = "Three Towns";
/** Set both when the site moves to its own domain, e.g. https://example.com and an empty base path. */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "/btown-area-events";
const ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://payxdre.github.io";
export const siteUrl = () => `${ORIGIN}${BASE_PATH}`;
/** Next adds the base path to its own links, but not to plain <a> and <img>. */
export const asset = (path: string) => `${BASE_PATH}${path}`;
