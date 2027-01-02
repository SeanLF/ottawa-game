import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const SERVER = process.env.DATA ?? "http://127.0.0.1:8318",
  MINUTES = Number(process.env.MINUTES ?? 10),
  DT = 0.05;
const PLACES = {
  rideau: [443, 638],
  dalhousie: [548, 700],
  elgin: [130, 380],
  slater: [10, 8],
  bank: [-370, -160],
  kingEdward: [840, 640],
};
type Place = keyof typeof PLACES;
interface JamRide {
  fleet: string;
  v: number;
  wait: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
}
interface JamWorld {
  rides: JamRide[];
  step: (dt: number) => void;
}
interface Tile {
  i: number;
  j: number;
  n: number;
  ground: Float32Array;
  levels: Float32Array | null;
}
const store = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) };
};
Object.assign(globalThis, {
  location: { search: `?still&hour=${process.env.HOUR ?? 8.5}`, href: SERVER },
  sessionStorage: store(),
  localStorage: store(),
  self: globalThis,
  ProgressEvent: class extends Event {},
});
const real = globalThis.fetch,
  KEPT = process.env.KEPT ?? mkdtempSync(join(tmpdir(), "jam-"));
globalThis.fetch = async (what, init) => {
  const path = (what instanceof Request ? what.url : String(what)).replace(SERVER, "");
  if (!path.startsWith("/")) return real(path.startsWith("/") ? SERVER + path : what, init);
  if (path === "/drives" && process.env.DRIVES) return new Response(readFileSync(process.env.DRIVES));
  const file = `${KEPT}/${path.replace(/[^a-z0-9.-]/gi, "_")}`;
  if (!existsSync(file)) {
    const r = await real(SERVER + path);
    if (!r.ok) return r;
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  return new Response(readFileSync(file));
};
const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
const THREE = await import("three");
THREE.DefaultLoadingManager.setURLModifier((url) => (url.startsWith("/") ? SERVER + url : url));
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
THREE.ImageBitmapLoader.prototype.load = function load(_, done) {
  done?.({ width: 1, height: 1, close() {} });
};
const rules = await server.ssrLoadModule("/src/life/traffic/traffic.json");
const given = JSON.parse(process.env.RULES ?? "{}") as Record<string, Record<string, unknown>>;
for (const [k, v] of Object.entries(given)) Object.assign(rules.default[k], v);
const core = await server.ssrLoadModule("/src/base/core/runtime-globals.ts"),
  me: { x: number; y: number; lift: number } = core.me,
  { traffic } = await server.ssrLoadModule("/src/life/traffic/traffic.ts");
const { deckAt, lay } = await server.ssrLoadModule("/src/place/ground/bridges/bridge-decks.ts"),
  { footing } = await server.ssrLoadModule("/src/life/people/footing.ts"),
  { terrain } = await server.ssrLoadModule("/src/place/ground/city-blocks/terrain.ts"),
  { CELL, floats, name } = core;
const read = async <T>(path: string): Promise<T> => (await fetch(path)).json(),
  blocks = new Map<string, Tile>(),
  land = terrain(blocks, { posts: () => [], gone: () => false, far: () => null });
for (const d of (await read<{ decks: Parameters<typeof lay>[0][] }>("/bridges")).decks) lay(d);
const pave = async (x: number, y: number, far = 360) => {
  for (let i = Math.floor((x - far) / CELL); i * CELL < x + far; i += 1)
    for (let j = Math.floor((y - far) / CELL); j * CELL < y + far; j += 1) {
      if (blocks.has(name(i, j))) continue;
      const { n, ground, levels } = await read<{ n: number; ground: string; levels: string | null }>(`/tile/${i}/${j}`);
      blocks.set(name(i, j), { i, j, n, ground: floats(ground), levels: levels ? floats(levels) : null });
    }
};
export const run = async (
  place: Place,
  minutes = MINUTES,
  seed = Number(process.env.SEED ?? 1),
  people: () => unknown[] = () => [],
) => {
  let toss = seed;
  Math.random = () => {
    toss = (toss * 1664525 + 1013904223) % 4294967296;
    return toss / 4294967296;
  };
  [me.x, me.y, me.lift] = [...PLACES[place], 3];
  await pave(PLACES[place][0], PLACES[place][1]);
  const world: JamWorld = await traffic(new THREE.Scene(), {
    solid: () => false,
    posts: () => [],
    height: (x: number, y: number) => footing(land.height(x, y), deckAt(x, y)),
    deck: deckAt,
    people,
  });
  for (let k = 0; k < (minutes * 60) / DT; k += 1) world.step(DT);
  return world;
};
export { DT, me, PLACES, server };

const LIMIT = { stand: 25, longest: 90, through: 0 };
const covers = (o: JamRide, [x, y]: number[]) => {
  const u = x - o.x,
    v = y - o.y,
    along = u * o.dx + v * o.dy;
  return along < o.front - 0.15 && along > o.rear + 0.15 && Math.abs(v * o.dx - u * o.dy) < o.wide / 2 - 0.05;
};
const outline = (o: JamRide): number[][] => {
  const half = o.fleet === "bikes" ? 0 : o.wide / 2;
  return [o.front, (o.front + o.rear) / 2, o.rear].flatMap((d) =>
    [half, -half].map((s) => [o.x + o.dx * d - o.dy * s, o.y + o.dy * d + o.dx * s]),
  );
};
const through = (a: JamRide, b: JamRide) =>
  Math.abs(a.x - b.x) < 9 &&
  Math.abs(a.y - b.y) < 9 &&
  Math.abs(a.z - b.z) < 3 &&
  !(a.fleet === "bikes" && b.fleet === "bikes") &&
  (outline(a).some((p) => covers(b, p)) || outline(b).some((p) => covers(a, p)));
export const measure = async (place: Place, minutes = MINUTES) => {
  const world: JamWorld = await run(place, 0),
    met = new Set(),
    ends = minutes * 60;
  let stand = 0,
    looks = 0,
    longest = 0;
  for (let k = 1; k * DT <= ends; k += 1) {
    world.step(DT);
    if (k % 10) continue;
    const { rides } = world,
      cars = rides.filter((r) => r.fleet === "cars");
    rides.forEach((a, i) => {
      for (let j = i + 1; j < rides.length; j += 1) if (through(a, rides[j])) met.add(a).add(rides[j]);
    });
    if (k * DT < ends / 2) continue;
    stand += cars.filter((r) => r.v < 0.25).length / cars.length;
    looks += 1;
    longest = Math.max(longest, ...cars.map((r) => r.wait));
  }
  return {
    place,
    cars: world.rides.filter((r) => r.fleet === "cars").length,
    stand: Math.round((100 * stand) / looks),
    longest: Math.round(longest),
    through: met.size,
  };
};
if (process.argv[1] === import.meta.filename) {
  const rows: Awaited<ReturnType<typeof measure>>[] = [];
  for (const place of (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PLACES)) as Place[])
    rows.push(await measure(place));
  console.table(rows);
  await server.close();
  process.exit(
    rows.some((r) => {
      const by: Record<string, number> = { stand: r.stand, longest: r.longest, through: r.through };
      return Object.entries(LIMIT).some(([k, most]) => by[k] > most);
    })
      ? 1
      : 0,
  );
}
