/**
 * Turns an extract of OpenHistoricalMap into what stood here in one year, in metres of the page. Run once, its output is committed:
 * node src/old/ohm.ts <Overpass answer, "out tags geom"> <frame.json, as the city server answers /frame> <folder with the blocks of the city, t33_*.json> > src/old/ohm.json
 */
import { existsSync, readFileSync } from "node:fs";
import { bent } from "../core/bent.ts";
import { pool } from "../player/wet.ts";
import { levelled } from "./bank.ts";
import { aside, ordered } from "./yard.ts";
import wide from "./streets.json" with { type: "json" };

type Spot = readonly [x: number, y: number];
interface Way {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: { lon: number; lat: number }[];
}
const YEAR = 1893,
  FAR = 9500,
  BENDS = 0.4,
  /** Rails are drawn finer than streets. */ EXACT = 0.05,
  CELL = 128,
  PACE = 10,
  TIED = 7,
  EVEN = 25,
  ROUNDS = 600,
  STEEPEST = 0.02,
  NARROW = new Set(["service", "footway", "path", "track"]);
/** The year of a date such as 1872-07-03, or null for one that nobody knows. */
const yearOf = (date: string | undefined): number | null => {
  const m = /^(\d{4})/.exec(date ?? "");
  return m ? Number(m[1]) : null;
};
/** Did it stand in that year? What has no date of birth does not count. */
const alive = ({ start_date, end_date }: Record<string, string>): boolean => {
  const from = yearOf(start_date),
    to = yearOf(end_date);
  return from !== null && from <= YEAR && (to === null ? !end_date : to >= YEAR);
};
/** The line with fewer points, nowhere further from the old one than `most` (Douglas and Peucker). */
const thinned = (line: Spot[], most: number): Spot[] => {
  const [a, b] = [line[0], line[line.length - 1]],
    ex = b[0] - a[0],
    ey = b[1] - a[1],
    l = ex * ex + ey * ey;
  let far = most,
    at = 0;
  line.forEach(([x, y], k) => {
    const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l)) : 0,
      d = Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y);
    if (d > far) {
      far = d;
      at = k;
    }
  });
  return at ? [...thinned(line.slice(0, at + 1), most).slice(0, -1), ...thinned(line.slice(at), most)] : [a, b];
};
const round = (v: number): number => Math.round(v * 10) / 10;
const area = (ring: Spot[]): number =>
  ring.reduce((s, [x, y], k) => {
    const [u, v] = ring[(k + 1) % ring.length];
    return s + (x * v - u * y) / 2;
  }, 0);
/** The smallest rectangle round a footprint: a corner and its two sides. Our houses of the time are rectangles, so a wing is lost here. */
const boxOf = (ring: Spot[]): { at: Spot; e: Spot; wide: number; deep: number } => {
  let best = { at: ring[0], e: [1, 0] as Spot, wide: Infinity, deep: Infinity };
  ring.forEach(([x, y], k) => {
    const [u, v] = ring[(k + 1) % ring.length],
      l = Math.hypot(u - x, v - y);
    if (l < 0.5) return;
    const e: Spot = [(u - x) / l, (v - y) / l],
      along = ring.map(([p, q]) => p * e[0] + q * e[1]),
      across = ring.map(([p, q]) => q * e[0] - p * e[1]),
      [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
    if ((a1 - a0) * (c1 - c0) < best.wide * best.deep)
      best = { at: [a0 * e[0] - c0 * e[1], a0 * e[1] + c0 * e[0]], e, wide: a1 - a0, deep: c1 - c0 };
  });
  return best;
};

const [source, frame] = process.argv.slice(2, 4).map((path) => JSON.parse(readFileSync(path, "utf8"))),
  folder = process.argv[4],
  { toLocal } = bent(frame);
/** The ground of today, without the bank of the highway, and its water. Null beyond the city. */
const blocks = new Map<string, { n: number; ground: Float32Array; wet: ReturnType<typeof pool> } | null>(),
  floats = (code: string): Float32Array => new Float32Array(Uint8Array.from(Buffer.from(code, "base64")).buffer);
const blockAt = (x: number, y: number) => {
  const at = `${Math.floor(x / CELL)}_${Math.floor(y / CELL)}`,
    file = `${folder}/t33_${at}.json`;
  if (!blocks.has(at)) {
    const d = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
    blocks.set(
      at,
      d && { n: d.n, ground: floats(d.ground), wet: pool(floats(d.pond ?? ""), floats(d.pondIndex ?? "")) },
    );
  }
  return blocks.get(at) ?? null;
};
const ground = levelled((x, y) => {
  const b = blockAt(x, y);
  if (!b) return null;
  const u = Math.round((x - Math.floor(x / CELL) * CELL) / 2),
    v = Math.round((y - Math.floor(y / CELL) * CELL) / 2);
  return b.ground[v * b.n + u];
});
/** Rails cannot follow every bump. Each place on a line takes the height of the ground, evened out with its neighbours and with the tracks beside it, and no line climbs more than 2 metres in a hundred; over water it hangs between the shores. */
const graded = (lines: Spot[][]): number[][] => {
  const at: { x: number; y: number; z: number; own: number | null; near: number[] }[] = [],
    cells = new Map<string, number[]>(),
    runs: number[][] = [];
  for (const line of lines) {
    let run: number[] = [];
    const close = (): void => {
      if (run.length > 1) runs.push(run);
      run = [];
    };
    const put = (x: number, y: number): void => {
      const z = ground(x, y);
      if (z === null) {
        close();
        return;
      }
      const n = at.length;
      at.push({ x, y, z, own: blockAt(x, y)?.wet(x, y) == null ? z : null, near: [] });
      if (run.length) {
        at[n - 1].near.push(n);
        at[n].near.push(n - 1);
      }
      run.push(n);
      const key = `${Math.floor(x / TIED)},${Math.floor(y / TIED)}`;
      cells.set(key, [...(cells.get(key) ?? []), n]);
    };
    put(...line[0]);
    for (let k = 1; k < line.length; k += 1) {
      const [[ax, ay], [bx, by]] = [line[k - 1], line[k]],
        n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / PACE));
      for (let q = 1; q <= n; q += 1) put(ax + ((bx - ax) * q) / n, ay + ((by - ay) * q) / n);
    }
    close();
  }
  at.forEach((p, n) => {
    for (let i = -1; i <= 1; i += 1)
      for (let j = -1; j <= 1; j += 1)
        for (const q of cells.get(`${Math.floor(p.x / TIED) + i},${Math.floor(p.y / TIED) + j}`) ?? [])
          if (q !== n && !p.near.includes(q) && Math.hypot(at[q].x - p.x, at[q].y - p.y) < TIED) p.near.push(q);
  });
  for (let k = 0; k < ROUNDS; k += 1)
    for (const p of at) {
      const mean = p.near.reduce((s, q) => s + at[q].z, 0) / p.near.length;
      p.z = p.own === null ? mean : (p.own + EVEN * mean) / (1 + EVEN);
    }
  for (let k = 0; k < ROUNDS; k += 1)
    at.forEach((p, n) => {
      for (const q of p.near)
        if (q > n) {
          const o = at[q],
            most = STEEPEST * Math.max(0.5, Math.hypot(o.x - p.x, o.y - p.y)),
            over = Math.abs(o.z - p.z) - most;
          if (over > 0) {
            const by = (Math.sign(o.z - p.z) * over) / 2;
            p.z += by;
            o.z -= by;
          }
        }
    });
  return runs.map((run) => run.flatMap((n) => [round(at[n].x), round(at[n].y), Math.round(at[n].z * 100) / 100]));
};
const ways = (source.elements as Way[])
  .flatMap(({ id, tags, geometry }) =>
    tags && geometry && alive(tags) ? [{ id, tags, line: geometry.map((p): Spot => toLocal(p.lon, p.lat)) }] : [],
  )
  .filter(({ line }) => line.some(([x, y]) => Math.hypot(x, y) < FAR));
const flat = (line: Spot[]): number[] => thinned(line, BENDS).flat().map(round),
  of = (key: string) => ways.filter(({ tags }) => key in tags);
/** The bridges stay: rails that pass under one are in nobody's way. */
const yard = ordered(of("railway").map(({ line }) => thinned(line, BENDS))),
  drawn = of("highway").map(({ tags, line }) => ({
    name: tags.name ?? "",
    ...(tags.highway === "primary" && { main: true }),
    ...(NARROW.has(tags.highway) && { narrow: true }),
    ...(tags.bridge && { bridge: true }),
    line: flat(line),
  }));
const streets = [
  ...aside(
    drawn.filter((s) => !s.bridge),
    yard.lines,
    (s) => (s.main ? wide.half.main : s.narrow ? wide.half.narrow : wide.half.plain),
  ).map((s) => ({
    ...s,
    line: drawn.includes(s) ? s.line : flat(s.line.flatMap((v, k) => (k % 2 ? [[s.line[k - 1], v] as Spot] : []))),
  })),
  ...drawn.filter((s) => s.bridge),
];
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
/** A footprint as a plot: its front from a to b, with the street on the right, and how far it reaches back. */
const houses = of("building").map(({ tags, line }) => {
  const ring = line.slice(0, -1),
    {
      at: [x, y],
      e: [ex, ey],
      wide,
      deep,
    } = boxOf(ring),
    corner = (u: number, v: number): Spot => [x + ex * u - ey * v, y + ey * u + ex * v];
  const sides: [Spot, Spot, number][] = [
    [corner(0, 0), corner(wide, 0), deep],
    [corner(wide, 0), corner(wide, deep), wide],
    [corner(wide, deep), corner(0, deep), deep],
    [corner(0, deep), corner(0, 0), wide],
  ];
  const [a, b, back] = sides
    .map((s) => ({ s, far: toStreet((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2) }))
    .sort((p, q) => p.far - q.far)[0].s;
  return {
    name: tags.name ?? "",
    kind: tags.amenity ?? (tags.building === "yes" ? (tags.tourism ?? "") : tags.building),
    year: yearOf(tags.start_date),
    plot: [...a, ...b, back].map(round),
    full: round(Math.abs(area(ring)) / (wide * deep)),
  };
});
process.stdout.write(
  `${JSON.stringify(
    {
      why: `Streets, railways, water and houses that stood here in ${YEAR}, out of OpenHistoricalMap by src/old/ohm.ts. Metres of the page. A rail is x, y and its height over the sea, all three for each place; src/old/yard.ts has put the tracks in order, and \`switches\` are the places where one ends on another. A house is its front from a to b with the street on the right, and its depth; \`full\` is the share of that rectangle its footprint fills.`,
      credit: "OpenHistoricalMap contributors, CC0",
      streets,
      rails: graded(yard.lines.map((line) => thinned(line, EXACT))),
      switches: yard.joints.map(({ x, y }) => [round(x), round(y)]),
      waters: of("natural").map(({ tags, line }) => ({ name: tags.name ?? "", line: flat(line) })),
      houses,
    },
    null,
    1,
  )
    .replace(/\n\s+(-?[\d.]+,?)/g, "$1")
    .replace(/(\d)\n\s+\]/g, "$1]")}\n`,
);
