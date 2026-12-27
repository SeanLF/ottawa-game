import book from "../src/shell/fr.json" with { type: "json" };
import intro from "../src/chrome/intro.json" with { type: "json" };

/** The page about privacy, for whoever wants to read it without the game. Its text is that of the page About, so there is one to keep right. */
const french = (says: string): string => (book as Record<string, string>)[says] ?? says;
const safe = (says: string): string => says.replace(/&/g, "&amp;").replace(/</g, "&lt;"),
  part = (lang: string, says: (s: string) => string): string =>
    `<section lang="${lang}"><h1>${safe(says("Privacy"))}</h1>${intro.privacy.map((s) => `<h2>${safe(says(s.title))}</h2>${s.says.map((l) => `<p>${safe(says(l)).replace(/https:\/\/[^\s,]+/g, (to) => `<a href="${to}">${to.slice(8)}</a>`)}</p>`).join("")}`).join("")}</section>`;
export const privacyPage = (): string => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark">
<title>Ottawa: privacy</title>
<meta name="description" content="What the game Ottawa keeps, why and for how long.">
<link rel="canonical" href="https://ottawa.seanfloyd.dev/privacy">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>body{font:1rem/1.6 system-ui,sans-serif;max-width:38rem;margin:0 auto;padding:3rem 1.25rem}h1{font-size:1.5rem;line-height:1.2;margin:2.5rem 0 .75rem}h2{font-size:1.125rem;line-height:1.3;margin:1.75rem 0 .5rem}p{margin:.75rem 0}a{color:inherit}</style>
<p><a href="/">Ottawa</a>, a game by <a href="https://seanfloyd.dev">seanfloyd.dev</a></p>
${part("en", (s) => s)}
${part("fr", french)}
</html>
`;
