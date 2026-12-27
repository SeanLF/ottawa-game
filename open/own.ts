/** Pictures that the build takes in under other names. The public code has none of them, so they lie on the site once more, for tools/assets.ts of the copy. */
export const PICTURES = ["src/chrome/scenes", "src/wheel/pictures", "src/wheel/scenes"];
/** What the public code has itself, or makes. Every other file of the site stands in its assets.sha256. */
export const OWN =
  /^(?:assets\/|(?:index|hop|404|privacy)\.html$|(?:favicon|icon-|apple-touch-icon|og)[\w-]*\.(?:svg|ico|png|jpg)$|(?:robots|llms)\.txt$|sitemap\.xml$|manifest\.webmanifest$|\.well-known\/|(?:credits|licences)\.txt$|_headers$|_routes\.json$)/;
