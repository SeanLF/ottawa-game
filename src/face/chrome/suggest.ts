const MOST = 3;
const LETTERS = /[\p{L}\p{M}\p{Nd}'’]*$/u,
  AGAIN = 2,
  NAMED = 2;
const plain = (w: string): string => w.replaceAll("’", "'").toLowerCase();
export const partial = (text: string): string => (LETTERS.exec(text)?.[0] ?? "").replace(/^['’]+/, "");
export const learned = (texts: Iterable<string>): string[] => {
  const seen = new Map<string, { word: string; n: number }>();
  for (const text of texts)
    for (const word of text.match(/[\p{L}'’]{3,}/gu) ?? []) {
      const k = plain(word),
        one = seen.get(k);
      if (one) one.n += 1;
      else seen.set(k, { word, n: 1 });
    }
  return [...seen.values()]
    .filter(({ n }) => n >= AGAIN)
    .sort((a, b) => b.n - a.n)
    .map(({ word }) => word);
};
export const suggest = (
  text: string,
  { names, own, known }: { names: readonly string[]; own: readonly string[]; known: readonly string[] },
): string[] => {
  const typed = partial(text),
    start = plain(typed),
    found = new Map<string, string>();
  if (!start) return [];
  const upper = typed.length > 1 && typed === typed.toUpperCase() && typed !== typed.toLowerCase();
  const take = (word: string, whole: boolean): void => {
    const k = plain(word);
    if (found.size >= MOST || found.has(k) || k.length <= start.length || !k.startsWith(start)) return;
    found.set(k, whole ? word : upper ? word.toUpperCase() : typed + word.slice(typed.length));
  };
  if (start.length >= NAMED) for (const name of names) take(name, true);
  for (const list of [own.slice(0, 200), known])
    for (const word of list) {
      if (found.size >= MOST) break;
      take(word, false);
    }
  return [...found.values()];
};
export const taken = (text: string, word: string): string =>
  `${text.slice(0, text.length - partial(text).length)}${word} `;
