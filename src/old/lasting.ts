/**
 * Finds the houses of 1893 (src/old/ohm.json) among the buildings of today. Run once, its output is committed:
 * node src/old/lasting.ts <folder with the blocks of the city, t33_*.json> > src/old/lasting.json
 */
import { existsSync, readFileSync } from "node:fs";

type Spot = [x: number, y: number];
interface House { name: string; kind: string; year: number; plot: number[]; full: number }
interface Today { own: number; walls: Float32Array[]; area: number }
const CELL = 128, SAME = 0.4, INSIDE = 0.7, LEAST = 25, FAR = 1, UNTIL = 1900;
/** What a kind of building in OpenHistoricalMap is in src/old/stock.json. The rest are homes. `public` is Parliament, which has models of its own. */
const USES: Record<string, string> = { commercial: "shop", hotel: "shop", place_of_worship: "church", industrial: "barn", shed: "back", school: "hall", college: "hall", hospital: "hall", townhall: "hall", courthouse: "hall", civic: "hall", bank: "hall" };
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")), folder = process.argv[2], { houses, streets } = read("src/old/ohm.json") as { houses: House[]; streets: { line: number[] }[] }, known = read("src/old/years.json").built as Record<string, number>;
const floats = (code: string): Float32Array => new Float32Array(Uint8Array.from(Buffer.from(code, "base64")).buffer), blocks = new Map<string, Today[] | null>();
const blockAt = (i: number, j: number): Today[] | null => {
  const file = `${folder}/t33_${i}_${j}.json`, had = blocks.get(file);
  if (had !== undefined) return had;
  const d = existsSync(file) ? read(file) : null, byHouse = new Map<number, Float32Array[]>();
  if (d) { const W = floats(d.walls); for (let k = 0; k < W.length; k += 8) if (!W[k + 4]) byHouse.set(W[k + 7], [...(byHouse.get(W[k + 7]) ?? []), W.subarray(k, k + 4)]); }
  const all = d && [...byHouse].map(([n, walls]): Today => ({ own: d.own[n], walls, area: Math.abs(walls.reduce((s, [ax, ay, bx, by]) => s + (ax * by - bx * ay) / 2, 0)) }));
  blocks.set(file, all);
  return all;
};
const holds = (walls: readonly Float32Array[], x: number, y: number): boolean => { let inside = false; for (const [ax, ay, bx, by] of walls) if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside; return inside; };
const rounded = (list: readonly number[]): number[] => list.map((v) => Math.round(v * 10) / 10);
const kerbs = streets.flatMap(({ line }) => line.slice(2).flatMap((_, k) => (k % 2 ? [] : [line.slice(k, k + 4)])));
const toStreet = (x: number, y: number): number => Math.min(...kerbs.map(([ax, ay, bx, by]) => { const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(ax + ex * t - x, ay + ey * t - y); }));
/** The same ground with its front on the side that suits the kind, the one nearer to a street: a church shows its gable, a shed its long side. */
const faced = ([ax, ay, bx, by, deep]: number[], use: string): number[] => {
  const wide = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / wide) * deep, ny = ((bx - ax) / wide) * deep;
  return (use === "church" && wide > deep) || ((use === "barn" || use === "back") && wide < deep) ? [[bx, by, bx + nx, by + ny, wide], [ax + nx, ay + ny, ax, ay, wide]].sort((p, q) => toStreet((p[0] + p[2]) / 2, (p[1] + p[3]) / 2) - toStreet((q[0] + q[2]) / 2, (q[1] + q[3]) / 2))[0] : [ax, ay, bx, by, deep];
};
const years: Record<string, number> = {}, gone: { name: string; use: string; year: number; plot: number[] }[] = [];
for (const { name, kind, year, plot, full } of houses) {
  const [ax, ay, bx, by, deep] = plot, wide = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / wide, uy = (by - ay) / wide, [mx, my]: Spot = [(ax + bx) / 2 - (uy * deep) / 2, (ay + by) / 2 + (ux * deep) / 2], [i, j] = [Math.floor(mx / CELL), Math.floor(my / CELL)];
  if (!blockAt(i, j)) continue;
  const round = new Map<number, Today>();
  for (let u = i - FAR; u <= i + FAR; u += 1) for (let v = j - FAR; v <= j + FAR; v += 1) for (const t of blockAt(u, v) ?? []) round.set(t.own, t);
  let still = false;
  for (const { own, walls, area } of round.values()) {
    let both = 0;
    for (let u = 0.5; u < wide; u += 1) for (let v = 0.5; v < deep; v += 1) if (holds(walls, ax + ux * u - uy * v, ay + uy * u + ux * v)) both += 1;
    if (both / (wide * deep * full + area - both) < SAME && !(area > LEAST && both / area > INSIDE)) continue;
    if ((known[own] ?? 0) > UNTIL) continue;
    still = true;
    if (!known[own]) years[own] = year;
  }
  const use = USES[kind] ?? "home";
  if (!still && kind !== "public") gone.push({ name, use, year, plot: rounded(faced(plot, use)) });
}
process.stdout.write(`${JSON.stringify({ why: "The houses of 1893 in OpenHistoricalMap, held against the buildings of today by src/old/lasting.ts. `years`: buildings of today that are the same house, by their number in OpenStreetMap, and the year they were built. `gone`: houses that stand no more, each its front from a to b with the street on the right and its depth in metres of the page. Its height is not known and its look is one of src/old/stock.json.", credit: "OpenHistoricalMap contributors, CC0", years, gone }, null, 1)}\n`);
