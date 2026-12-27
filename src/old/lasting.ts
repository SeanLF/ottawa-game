/**
 * Finds out which buildings of today stood in 1893, and which houses of that time stand no more. Nothing of today stands unless one of these proves it: the map of 1893 (src/old/ohm.json) has a house on the same ground and no later year is known, or it is on a heritage list with a year (src/old/years.json), or it is named by hand in src/old/stock.json. A tall one needs more, because a new house often keeps the ground of the old one. And one that the page could only draw with the walls of today is counted as gone: a house of the time stands on its ground instead.
 * Run once, its output is committed: node src/old/lasting.ts <folder grow> > src/old/lasting.json
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { learns, lotsOf } from "../houses/lot.ts";

type Spot = [x: number, y: number];
interface House {
  name: string;
  kind: string;
  year: number;
  plot: number[];
  full: number;
}
interface Today {
  own: number;
  walls: Float32Array[];
  area: number;
  top: number;
}
const CELL = 128,
  SAME = 0.4,
  INSIDE = 0.7,
  LEAST = 25,
  FAR = 1,
  /** Higher than four storeys, in metres, and how much of the old ground such a house has to share. */ TALL = 15,
  WHOLE = 0.6,
  /** No single house covers so many square metres. */ GREAT = 700;
/** What a kind of building in OpenHistoricalMap is in src/old/stock.json. The rest are homes. `public` is Parliament, which has models of its own. */
const USES: Record<string, string> = {
  commercial: "shop",
  hotel: "shop",
  place_of_worship: "church",
  industrial: "barn",
  shed: "back",
  school: "hall",
  college: "hall",
  hospital: "hall",
  townhall: "hall",
  courthouse: "hall",
  civic: "hall",
  bank: "hall",
};
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")),
  grow = process.argv[2],
  { houses, streets } = read("src/old/ohm.json") as { houses: House[]; streets: { line: number[] }[] };
const { built, listed } = read("src/old/years.json") as {
    built: Record<string, number>;
    listed: Record<string, [name: string, thing: string]>;
  },
  { until, byHand, stands, lost } = read("src/old/stock.json") as {
    until: number;
    lost: { name: string; use: string; year: number; plot: number[] }[];
    stands: string[];
    byHand: Record<string, [year: number, name: string]>;
  };
const newest = readdirSync(`${grow}/cache`)
    .filter((f) => f.startsWith("made_kinds_"))
    .map((f) => `${grow}/cache/${f}`)
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0],
  kinds = read(newest) as Record<string, number>;
interface Mark {
  own: number[];
  only?: string[];
  file: string;
  x: number;
  y: number;
}
const marks = (
    [
      ...read(`${grow}/page/models/index.json`),
      ...read(`${grow}/page/models/kit/parts-${read("src/parts/looks.json").version}.json`),
    ] as Mark[]
  ).filter((m) => !m.only),
  alone = marks.filter((m) => !m.own.length && stands.some((s) => m.file.endsWith(s))),
  modelled = new Set(marks.flatMap((m) => m.own)),
  pictured = new Set((read("src/houses/rows.json") as { own: number }[]).map((r) => r.own));
const floats = (code: string): Float32Array => new Float32Array(Uint8Array.from(Buffer.from(code, "base64")).buffer),
  blocks = new Map<string, Today[] | null>(),
  high = new Map<number, number>(),
  drawn = new Set<number>([...modelled, ...pictured]);
const blockAt = (i: number, j: number): Today[] | null => {
  const file = `${grow}/cache/t34_${i}_${j}.json`,
    had = blocks.get(file);
  if (had !== undefined) return had;
  const d = existsSync(file) ? read(file) : null,
    byHouse = new Map<number, Float32Array[]>(),
    W = d ? floats(d.walls) : new Float32Array(),
    lots = d ? lotsOf(d.own, W, kinds) : [];
  for (let k = 0; k < W.length; k += 8)
    if (!W[k + 4]) byHouse.set(W[k + 7], [...(byHouse.get(W[k + 7]) ?? []), W.subarray(k, k + 4)]);
  for (const lot of lots) {
    high.set(lot.own, Math.max(high.get(lot.own) ?? 0, lot.top));
    if (learns(lot, [], true)) drawn.add(lot.own);
  }
  const all =
    d &&
    [...byHouse].map(
      ([n, walls]): Today => ({
        own: d.own[n],
        walls,
        area: Math.abs(walls.reduce((s, [ax, ay, bx, by]) => s + (ax * by - bx * ay) / 2, 0)),
        top: lots[n].top,
      }),
    );
  blocks.set(file, all);
  return all;
};
const holds = (walls: readonly Float32Array[], x: number, y: number): boolean => {
  let inside = false;
  for (const [ax, ay, bx, by] of walls)
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  return inside;
};
const rounded = (list: readonly number[]): number[] => list.map((v) => Math.round(v * 10) / 10);
const kerbs = streets.flatMap(({ line }) => line.slice(2).flatMap((_, k) => (k % 2 ? [] : [line.slice(k, k + 4)])));
const toStreet = (x: number, y: number): number =>
  Math.min(
    ...kerbs.map(([ax, ay, bx, by]) => {
      const ex = bx - ax,
        ey = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
      return Math.hypot(ax + ex * t - x, ay + ey * t - y);
    }),
  );
/** The same ground with its front on the side that suits the kind, the one nearer to a street: a church shows its gable, a shed its long side. */
const faced = ([ax, ay, bx, by, deep]: number[], use: string): number[] => {
  const wide = Math.hypot(bx - ax, by - ay),
    nx = (-(by - ay) / wide) * deep,
    ny = ((bx - ax) / wide) * deep;
  return (use === "church" && wide > deep) || ((use === "barn" || use === "back") && wide < deep)
    ? [
        [bx, by, bx + nx, by + ny, wide],
        [ax + nx, ay + ny, ax, ay, wide],
      ].sort(
        (p, q) => toStreet((p[0] + p[2]) / 2, (p[1] + p[3]) / 2) - toStreet((q[0] + q[2]) / 2, (q[1] + q[3]) / 2),
      )[0]
    : [ax, ay, bx, by, deep];
};
for (const file of readdirSync(`${grow}/cache`)) {
  const m = /^t34_(-?\d+)_(-?\d+)\.json$/.exec(file);
  if (m) blockAt(Number(m[1]), Number(m[2]));
}
type Proof = [year: number, name: string, by: string, high: number, drawn: "model" | "photo" | "learned"];
const stood: Record<string, Proof> = {},
  gone: { name: string; use: string; year: number; plot: number[] }[] = [],
  proves = (own: number, year: number, name: string, by: string): boolean => {
    if (!drawn.has(own) || !high.has(own)) return false;
    stood[own] ??= [
      year,
      name,
      by,
      Math.round((high.get(own) ?? 0) * 10) / 10,
      modelled.has(own) ? "model" : pictured.has(own) ? "photo" : "learned",
    ];
    return true;
  };
for (const [own, [year, name]] of Object.entries(byHand)) proves(Number(own), year, name, "by hand");
for (const { name, kind, year, plot, full } of houses) {
  const [ax, ay, bx, by, deep] = plot,
    wide = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / wide,
    uy = (by - ay) / wide,
    [mx, my]: Spot = [(ax + bx) / 2 - (uy * deep) / 2, (ay + by) / 2 + (ux * deep) / 2],
    [i, j] = [Math.floor(mx / CELL), Math.floor(my / CELL)];
  if (!blockAt(i, j)) continue;
  const round = new Map<number, Today>();
  for (let u = i - FAR; u <= i + FAR; u += 1)
    for (let v = j - FAR; v <= j + FAR; v += 1) for (const t of blockAt(u, v) ?? []) round.set(t.own, t);
  let still = alone.some((m) => Math.hypot(m.x - mx, m.y - my) < Math.max(wide, deep) / 2);
  for (const { own, walls, area, top } of round.values()) {
    let both = 0;
    for (let u = 0.5; u < wide; u += 1)
      for (let v = 0.5; v < deep; v += 1) if (holds(walls, ax + ux * u - uy * v, ay + uy * u + ux * v)) both += 1;
    const share = both / (wide * deep * full + area - both);
    if (share < SAME && !(area > LEAST && both / area > INSIDE)) continue;
    if (stood[own]) {
      still = true;
      continue;
    }
    if ((built[own] ?? 0) > until || (top > TALL && share < WHOLE && !modelled.has(own))) continue;
    if (proves(own, year, name || listed[own]?.[0] || "", "OpenHistoricalMap")) still = true;
  }
  const use = USES[kind] ?? (wide * deep * full > GREAT ? "hall" : "home");
  if (!still && kind !== "public") gone.push({ name, use, year, plot: rounded(faced(plot, use)) });
}
for (const [own, [name, thing]] of Object.entries(listed))
  if ((high.get(Number(own)) ?? 0) <= TALL || modelled.has(Number(own)))
    proves(Number(own), built[own], name, `Wikidata ${thing}`);
for (const { name, use, year, plot } of lost) gone.push({ name, use, year, plot });
const why =
  "Written by src/old/lasting.ts. `stood`: the buildings of today that stood in 1893, by their number in OpenStreetMap: the year they were built, their name, what proves it, their height in metres, and what draws them. Every other building of today is gone in the 1890s. `gone`: houses of 1893 that stand no more, or that the page has no look of the time for, each its front from a to b with the street on the right and its depth in metres of the page. Its height is not known and its look is one of src/old/stock.json.";
process.stdout.write(
  `{\n "why": ${JSON.stringify(why)},\n "credit": "OpenHistoricalMap contributors, CC0; Wikidata, CC0",\n "stood": {\n${Object.entries(
    stood,
  )
    .map(([own, row]) => `  "${own}": ${JSON.stringify(row)}`)
    .join(",\n")}\n },\n "gone": [\n${gone.map((g) => `  ${JSON.stringify(g)}`).join(",\n")}\n ]\n}\n`,
);
