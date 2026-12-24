export type Row = [street: string, homes: (string | number)[]];
export interface Home { name: string; x: number; y: number }
export const plain = (s: string): string => s.normalize("NFD").replace(/[\p{M}'’.,]/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const SHORT: Record<string, string> = { st: "street", ave: "avenue", av: "avenue", rd: "road", dr: "drive", blvd: "boulevard", cres: "crescent", ct: "court", pl: "place", pvt: "private", terr: "terrace", sq: "square", w: "west", e: "east", n: "north", s: "south" };
export const homes = (rows: Row[], text: string, most = 5): Home[] => {
  const [, number, rest] = /^(\d+[a-z]?)\s+(\S.*)$/.exec(plain(text)) ?? [];
  if (!number) return [];
  const words = rest.split(" "), out: (Home & { off: number })[] = [], whole = Number.parseInt(number, 10);
  for (const [street, list] of rows) {
    const parts = plain(street).split(" ");
    if (!words.every((w, k) => parts.some((p) => p.startsWith(w) || (k > 0 && p === SHORT[w])))) continue;
    let best = -1, least = Infinity;
    for (let k = 0; k < list.length; k += 3) {
      const name = String(list[k]).toLowerCase(), off = name === number ? 0 : name.startsWith(number) && !/^\d/.test(name.slice(number.length)) ? 0.5 : Math.abs(Number.parseInt(name, 10) - whole) + ((Number.parseInt(name, 10) - whole) % 2 ? 1.5 : 1);
      if (off < least) [best, least] = [k, off];
    }
    if (best >= 0 && least <= 12) out.push({ name: `${list[best]} ${street}`, x: Number(list[best + 1]), y: Number(list[best + 2]), off: least });
  }
  return out.sort((a, b) => a.off - b.off || a.name.length - b.name.length).slice(0, most).map(({ name, x, y }) => ({ name, x, y }));
};
