import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const SERVER = process.env.DATA ?? "http://127.0.0.1:8318", MINUTES = Number(process.env.MINUTES ?? 10), DT = 0.05;
const PLACES = { rideau: [443, 638], dalhousie: [548, 700], elgin: [130, 380], slater: [10, 8], bank: [-370, -160], kingEdward: [840, 640] };
const store = () => { const kept = new Map(); return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }; };
Object.assign(globalThis, { location: { search: `?still&hour=${process.env.HOUR ?? 8.5}`, href: SERVER }, sessionStorage: store(), localStorage: store(), self: globalThis, ProgressEvent: class extends Event {} });
const real = globalThis.fetch, KEPT = process.env.KEPT ?? mkdtempSync(join(tmpdir(), "jam-"));
globalThis.fetch = async (what, init) => {
  const path = (what instanceof Request ? what.url : String(what)).replace(SERVER, "");
  if (!path.startsWith("/")) return real(path.startsWith("/") ? SERVER + path : what, init);
  if (path === "/drives" && process.env.DRIVES) return new Response(readFileSync(process.env.DRIVES));
  const file = `${KEPT}/${path.replace(/[^a-z0-9.-]/gi, "_")}`;
  if (!existsSync(file)) { const r = await real(SERVER + path); if (!r.ok) return r; writeFileSync(file, Buffer.from(await r.arrayBuffer())); }
  return new Response(readFileSync(file));
};
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error" });
const THREE = await import("three");
THREE.DefaultLoadingManager.setURLModifier((url) => (url.startsWith("/") ? SERVER + url : url));
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
THREE.ImageBitmapLoader.prototype.load = function load(_, done) { done({ width: 1, height: 1, close() {} }); };
const rules = await server.ssrLoadModule("/src/traffic.json");
for (const [k, v] of Object.entries(JSON.parse(process.env.RULES ?? "{}"))) Object.assign(rules.default[k], v);
const { me } = await server.ssrLoadModule("/src/core.ts"), { traffic } = await server.ssrLoadModule("/src/traffic.ts");
const dips = ({ ways }) => {
  const parts = ways.flatMap(([a, b, , , , , rank, up, , ...at]) => (rank < 0 ? [] : Array.from({ length: at.length / 2 - 1 }, (_, k) => ({ a, b, up, p: at.slice(k * 2, k * 2 + 4) })))), out = [];
  for (const over of parts) if (over.up) for (const under of parts) {
    if (under.up || [under.a, under.b].some((n) => n === over.a || n === over.b)) continue;
    const [x, y, u, v] = over.p, [q, r, s, t] = under.p, cross = (u - x) * (t - r) - (v - y) * (s - q);
    if (!cross) continue;
    const f = ((q - x) * (t - r) - (r - y) * (s - q)) / cross, g = ((q - x) * (v - y) - (r - y) * (u - x)) / cross;
    if (f < 0 || f > 1 || g < 0 || g > 1) continue;
    const at = [x + (u - x) * f, y + (v - y) * f];
    out.push(at);
  }
  return out;
};
const net = await (await fetch("/drives")).json(), holes = dips(net), tops = new Set(net.ways.filter((w) => w[7]).flatMap((w) => [w[0], w[1]]));
const ramps = net.ways.filter((w) => w[6] >= 0 && !w[7] && (tops.has(w[0]) || tops.has(w[1]))).flatMap((w) => { const at = w.slice(9), half = (w[2] + w[3]) * w[4] / 2 + 1; return Array.from({ length: at.length / 2 - 1 }, (_, k) => [...at.slice(k * 2, k * 2 + 4), half]); });
const onRamp = (x, y) => ramps.some(([a, b, c, d, half]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(a + u * t - x, b + v * t - y) < half; });
const ground = (x, y) => { let low = 0; for (const [a, b] of holes) { const d = Math.hypot(x - a, y - b); if (d < 75) low = Math.min(low, -5 * Math.min(1, (75 - d) / 60)); } return low && onRamp(x, y) ? 0 : low; };
export const run = async (place, minutes = MINUTES, seed = Number(process.env.SEED ?? 1), people = () => []) => {
  let toss = seed;
  Math.random = () => { toss = (toss * 1664525 + 1013904223) % 4294967296; return toss / 4294967296; };
  [me.x, me.y, me.lift] = [...PLACES[place], 3];
  const world = await traffic(new THREE.Scene(), { solid: () => false, posts: () => [], height: ground, deck: () => 0, people });
  for (let k = 0; k < minutes * 60 / DT; k += 1) world.step(DT);
  return world;
};
export { PLACES, server, me, DT };

const LIMIT = { stand: 25, longest: 90, through: 0 };
const covers = (o, [x, y]) => { const u = x - o.x, v = y - o.y, along = u * o.dx + v * o.dy; return along < o.front - 0.15 && along > o.rear + 0.15 && Math.abs(v * o.dx - u * o.dy) < o.wide / 2 - 0.05; };
const outline = (o) => { const half = o.fleet === "bikes" ? 0 : o.wide / 2; return [o.front, (o.front + o.rear) / 2, o.rear].flatMap((d) => [half, -half].map((s) => [o.x + o.dx * d - o.dy * s, o.y + o.dy * d + o.dx * s])); };
const through = (a, b) => Math.abs(a.x - b.x) < 9 && Math.abs(a.y - b.y) < 9 && Math.abs(a.z - b.z) < 3 && !(a.fleet === "bikes" && b.fleet === "bikes") && (outline(a).some((p) => covers(b, p)) || outline(b).some((p) => covers(a, p)));
export const measure = async (place, minutes = MINUTES) => {
  const world = await run(place, 0), met = new Set(), ends = minutes * 60;
  let stand = 0, looks = 0, longest = 0;
  for (let k = 1; k * DT <= ends; k += 1) {
    world.step(DT);
    if (k % 10) continue;
    const { rides } = world, cars = rides.filter((r) => r.fleet === "cars");
    rides.forEach((a, i) => { for (let j = i + 1; j < rides.length; j += 1) if (through(a, rides[j])) met.add(a).add(rides[j]); });
    if (k * DT < ends / 2) continue;
    stand += cars.filter((r) => r.v < 0.25).length / cars.length;
    looks += 1;
    longest = Math.max(longest, ...cars.map((r) => r.wait));
  }
  return { place, cars: world.rides.filter((r) => r.fleet === "cars").length, stand: Math.round(100 * stand / looks), longest: Math.round(longest), through: met.size };
};
if (process.argv[1] === import.meta.filename) {
  const rows = [];
  for (const place of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLACES)) rows.push(await measure(place));
  console.table(rows);
  await server.close();
  process.exit(rows.some((r) => Object.entries(LIMIT).some(([k, most]) => r[k] > most)) ? 1 : 0);
}
