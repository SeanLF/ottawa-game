import MiniSearch from "minisearch";

export type Row = [street: string, homes: (string | number)[]];
export interface Home {
  name: string;
  x: number;
  y: number;
  far: number;
}
const SHORT: Record<string, string> = {
  st: "street",
  ave: "avenue",
  av: "avenue",
  rd: "road",
  dr: "drive",
  blvd: "boulevard",
  cres: "crescent",
  ct: "court",
  pl: "place",
  pvt: "private",
  terr: "terrace",
  sq: "square",
  w: "west",
  e: "east",
  n: "north",
  s: "south",
  o: "ouest",
};
const SAINT: Record<string, string> = { saint: "st", sainte: "ste" };
const parts = (s: string): string[] =>
  s
    .normalize("NFD")
    .replace(/[\p{M}'’.,]/gu, "")
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => SAINT[w] ?? w);
const FARTHEST = 12,
  loose = (w: string) => (w.length < 4 ? false : w.length < 6 ? 1 : 2);
const offOf = (name: string, number: string, whole: number): number => {
  if (name === number) return 0;
  if (name.startsWith(number) && !/^\d/.test(name.slice(number.length))) return 0.5;
  const off = Math.abs(Number.parseInt(name, 10) - whole);
  return off + (off % 2 ? 1.5 : 1);
};
export const numbered = (text: string): boolean => /^\s*\d/.test(text);
/** Each row holds the homes of one street in one place: number, x, y, each x and y counted from the home before. */
export const homes = (rows: Row[]) => {
  const streets = rows.map(([street]) => parts(street)),
    index = new MiniSearch<{ id: number; text: string }>({
      fields: ["text"],
      tokenize: parts,
      processTerm: (t) => t,
      searchOptions: { combineWith: "AND", prefix: true, fuzzy: loose },
    });
  index.addAll(rows.map(([street], id) => ({ id, text: street })));
  const nearest = ([street, list]: Row, number: string, whole: number) => {
    let best: Omit<Home, "far"> | null = null,
      least = Infinity,
      x = 0,
      y = 0;
    for (let k = 0; k < list.length; k += 3) {
      x += Number(list[k + 1]);
      y += Number(list[k + 2]);
      const off = offOf(String(list[k]).toLowerCase(), number, whole);
      if (off < least) [best, least] = [{ name: `${list[k]} ${street}`, x, y }, off];
    }
    return best && least <= FARTHEST ? { ...best, off: least } : null;
  };
  return (text: string, from: { x: number; y: number }, most = 5): Home[] => {
    const [number, ...words] = parts(text);
    if (!words.length || !/^\d+[a-z]?$/.test(number)) return [];
    const same = streets.flatMap((own, id) =>
      words.every((w, k) => own.some((p) => p.startsWith(w) || (k > 0 && p === SHORT[w])))
        ? [{ id, part: words.filter((w) => !own.includes(w) && !own.includes(SHORT[w])).length }]
        : [],
    );
    const found = same.length ? same : index.search(words.join(" ")).map((f, k) => ({ id: f.id as number, part: k }));
    return found
      .flatMap(({ id, part }) => {
        const home = nearest(rows[id], number, Number.parseInt(number, 10));
        return home ? [{ ...home, part, far: Math.hypot(home.x - from.x, home.y - from.y) }] : [];
      })
      .sort((a, b) => a.off - b.off || a.part - b.part || a.far - b.far)
      .slice(0, most)
      .map(({ name, x, y, far }) => ({ name, x, y, far }));
  };
};
