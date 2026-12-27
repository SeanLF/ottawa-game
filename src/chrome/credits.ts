import groups from "./credits.json" with { type: "json" };

export interface Part {
  title: string;
  lines: string[];
}
export interface Work {
  title: string;
  author: string;
  from: string;
  licence: string;
}
export const OPENING = "Acknowledgements",
  known: ReadonlySet<string> = new Set([OPENING, ...groups.flatMap((g) => g.parts)]);
/** The file in its parts. What follows a gap without a title of ours belongs to the part before it, such as the rest of a licence, so that no line is ever lost. */
export const partsIn = (text: string): Part[] =>
  text
    .trim()
    .split(/\n\n+/)
    .reduce<Part[]>((all, one) => {
      const [title, ...lines] = one.split("\n"),
        last = all.at(-1);
      if (known.has(title) || !last) all.push({ title, lines });
      else last.lines.push(title, ...lines);
      return all;
    }, []);
const COMMONS = "https://commons.wikimedia.org/wiki/File:";
/** A line that names one work, its author, where it lies and its licence; null for every other line. */
export const workOf = (line: string): Work | null => {
  const [, title, author, from, licence] = /^(.+?): (.+), (https?:\/\/\S+) \(([^()]+)\)$/.exec(line) ?? [];
  if (title) return { title, author, from, licence };
  const [, by, terms, file] = /^(.+?), (CC[^,]*|[Pp]ublic domain[^,]*), Wikimedia Commons (.+\.\w+)$/.exec(line) ?? [];
  return file
    ? {
        title: file.replace(/\.\w+$/, ""),
        author: by,
        from: COMMONS + encodeURIComponent(file.replaceAll(" ", "_")),
        licence: terms,
      }
    : null;
};
export interface Piece {
  kind: "text" | "link" | "licence";
  text: string;
  href?: string;
}
const CC = "https://creativecommons.org/",
  TERMS =
    /(https?:\/\/[^\s,)]+[^\s,).])|\(((?:CC|MIT|ISC|ODbL|SIL Open|Open Government|[Pp]ublic domain)[^()]*)\)|(?<=, )(CC(?:0| BY)[^,;.]*(?:\.\d)?)(?=[,;.]|$)/g;
/** Where the words of a licence lie, for those of Creative Commons. */
const deedOf = (text: string): string | undefined => {
  const [, terms, version] = /^CC (BY[A-Z-]*) (\d\.\d(?: DE)?)$/.exec(text) ?? [];
  return terms
    ? `${CC}licenses/${terms}/${version.replace(" ", "/")}/`.toLowerCase()
    : /^CC0/.test(text)
      ? `${CC}publicdomain/zero/1.0/`
      : undefined;
};
const named = (href: string): string | null => {
  const [, terms, version] = /^https:\/\/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)\/?$/.exec(href) ?? [];
  return terms ? `CC ${terms.toUpperCase()} ${version}` : href.startsWith(`${CC}publicdomain/zero`) ? "CC0 1.0" : null;
};
/** A line in its pieces: words, links and licences. After a licence no comma is left. */
export const piecesOf = (line: string): Piece[] => {
  const all: Piece[] = [];
  let at = 0;
  for (const m of line.matchAll(TERMS)) {
    if (m.index > at) all.push({ kind: "text", text: line.slice(at, m.index) });
    const [whole, href, inside, bare] = m,
      terms = inside ?? bare ?? named(href);
    all.push(
      terms
        ? { kind: "licence", text: terms, href: href ?? deedOf(terms) }
        : { kind: "link", text: new URL(href).hostname.replace(/^www\./, ""), href },
    );
    at = m.index + whole.length;
  }
  if (at < line.length) all.push({ kind: "text", text: line.slice(at) });
  return all.map((p, k) =>
    p.kind === "text" && all[k - 1]?.kind === "licence" ? { ...p, text: p.text.replace(/^, /, " ") } : p,
  );
};
/** What is said about a whole list, without the list of licences: each work in it has its own. */
export const shorter = (line: string): string => line.replace(/\s*Licences: .*$/, "");
export const licenceOf = (text: string): Piece => ({ kind: "licence", text, href: deedOf(text) });
const ABOVE: Record<string, "data" | "about"> = { export: "data", import: "data", privacy: "about", credits: "about" };
/** One step back from a page behind the first tab. */
export const up = (page: string): "" | "credits" | "data" | "about" =>
  page.startsWith("credits ") ? "credits" : (ABOVE[page] ?? "");
/** Pages of text: there is nothing to choose, so the arrows scroll. */
export const reads = (page: string): boolean => page === "privacy" || page.startsWith("credits ");
