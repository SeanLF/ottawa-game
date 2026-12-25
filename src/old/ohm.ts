/**
 * Turns an extract of OpenHistoricalMap into what stood here in one year, in metres of the page. Run once, its output is committed:
 * node src/old/ohm.ts <Overpass answer, "out tags geom"> <frame.json, as the city server answers /frame> > src/old/ohm.json
 */
import { readFileSync } from "node:fs";
import { bent } from "../bent.ts";

type Spot = [x: number, y: number];
interface Way { type: string; id: number; tags?: Record<string, string>; geometry?: { lon: number; lat: number }[] }
const YEAR = 1893, FAR = 9500, BENDS = 0.4, NARROW = new Set(["service", "footway", "path", "track"]);
/** The year of a date such as 1872-07-03, or null for one that nobody knows. */
const yearOf = (date: string | undefined): number | null => { const m = /^(\d{4})/.exec(date ?? ""); return m ? Number(m[1]) : null; };
/** Did it stand in that year? What has no date of birth does not count. */
const alive = ({ start_date, end_date }: Record<string, string>): boolean => { const from = yearOf(start_date), to = yearOf(end_date); return from !== null && from <= YEAR && (to === null ? !end_date : to >= YEAR); };
/** The line with fewer points, nowhere further from the old one than `most` (Douglas and Peucker). */
const thinned = (line: Spot[], most: number): Spot[] => {
  const [a, b] = [line[0], line[line.length - 1]], ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey;
  let far = most, at = 0;
  line.forEach(([x, y], k) => { const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / l)) : 0, d = Math.hypot(a[0] + ex * t - x, a[1] + ey * t - y); if (d > far) { far = d; at = k; } });
  return at ? [...thinned(line.slice(0, at + 1), most).slice(0, -1), ...thinned(line.slice(at), most)] : [a, b];
};
const area = (ring: Spot[]): number => ring.reduce((s, [x, y], k) => { const [u, v] = ring[(k + 1) % ring.length]; return s + (x * v - u * y) / 2; }, 0);
/** The smallest rectangle round a footprint: a corner and its two sides. Our houses of the time are rectangles, so a wing is lost here. */
const boxOf = (ring: Spot[]): { at: Spot; e: Spot; wide: number; deep: number } => {
  let best = { at: ring[0], e: [1, 0] as Spot, wide: Infinity, deep: Infinity };
  ring.forEach(([x, y], k) => {
    const [u, v] = ring[(k + 1) % ring.length], l = Math.hypot(u - x, v - y);
    if (l < 0.5) return;
    const e: Spot = [(u - x) / l, (v - y) / l], along = ring.map(([p, q]) => p * e[0] + q * e[1]), across = ring.map(([p, q]) => q * e[0] - p * e[1]), [a0, a1, c0, c1] = [Math.min(...along), Math.max(...along), Math.min(...across), Math.max(...across)];
    if ((a1 - a0) * (c1 - c0) < best.wide * best.deep) best = { at: [a0 * e[0] - c0 * e[1], a0 * e[1] + c0 * e[0]], e, wide: a1 - a0, deep: c1 - c0 };
  });
  return best;
};
const round = (v: number): number => Math.round(v * 10) / 10;

const [source, frame] = process.argv.slice(2).map((path) => JSON.parse(readFileSync(path, "utf8"))), { toLocal } = bent(frame);
const ways = (source.elements as Way[]).flatMap(({ id, tags, geometry }) => (tags && geometry && alive(tags) ? [{ id, tags, line: geometry.map((p): Spot => toLocal(p.lon, p.lat)) }] : [])).filter(({ line }) => line.some(([x, y]) => Math.hypot(x, y) < FAR));
const flat = (line: Spot[]): number[] => thinned(line, BENDS).flat().map(round), of = (key: string) => ways.filter(({ tags }) => key in tags);
const streets = of("highway").map(({ tags, line }) => ({ name: tags.name ?? "", ...(tags.highway === "primary" && { main: true }), ...(NARROW.has(tags.highway) && { narrow: true }), ...(tags.bridge && { bridge: true }), line: flat(line) }));
const kerbs = streets.flatMap(({ line }) => line.slice(2).flatMap((_, k) => (k % 2 ? [] : [line.slice(k, k + 4)])));
const toStreet = (x: number, y: number): number => Math.min(...kerbs.map(([ax, ay, bx, by]) => { const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(ax + ex * t - x, ay + ey * t - y); }));
/** A footprint as a plot: its front from a to b, with the street on the right, and how far it reaches back. */
const houses = of("building").map(({ tags, line }) => {
  const ring = line.slice(0, -1), { at: [x, y], e: [ex, ey], wide, deep } = boxOf(ring), corner = (u: number, v: number): Spot => [x + ex * u - ey * v, y + ey * u + ex * v];
  const sides: [Spot, Spot, number][] = [[corner(0, 0), corner(wide, 0), deep], [corner(wide, 0), corner(wide, deep), wide], [corner(wide, deep), corner(0, deep), deep], [corner(0, deep), corner(0, 0), wide]];
  const [a, b, back] = sides.map((s) => ({ s, far: toStreet((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2) })).sort((p, q) => p.far - q.far)[0].s;
  return { name: tags.name ?? "", kind: tags.amenity ?? (tags.building === "yes" ? (tags.tourism ?? "") : tags.building), year: yearOf(tags.start_date), plot: [...a, ...b, back].map(round), full: round(Math.abs(area(ring)) / (wide * deep)) };
});
process.stdout.write(`${JSON.stringify({ why: `Streets, railways, water and houses that stood here in ${YEAR}, out of OpenHistoricalMap by src/old/ohm.ts. Metres of the page. A house is its front from a to b with the street on the right, and its depth; \`full\` is the share of that rectangle its footprint fills.`, credit: "OpenHistoricalMap contributors, CC0", streets, rails: of("railway").map(({ tags, line }) => ({ name: tags.name ?? "", ...(tags.bridge && { bridge: true }), line: flat(line) })), waters: of("natural").map(({ tags, line }) => ({ name: tags.name ?? "", line: flat(line) })), houses }, null, 1).replace(/\n\s+(-?[\d.]+,?)/g, "$1").replace(/(\d)\n\s+\]/g, "$1]")}\n`);
