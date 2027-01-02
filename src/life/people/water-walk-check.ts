import { createServer } from "vite";
import type { Person } from "./person.ts";

const SERVER = process.env.DATA ?? "http://127.0.0.1:8318",
  MINUTES = 2,
  DT = 0.1,
  SPOTS = { locks: [-20, 590], bank: [-750, 1230], falls: [30, 2220] };
const store = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
  };
};
Object.assign(globalThis, {
  location: { search: "?still&hour=13", href: SERVER },
  sessionStorage: store(),
  localStorage: store(),
  self: globalThis,
  ProgressEvent: class extends Event {},
  createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
});
const real = globalThis.fetch;
globalThis.fetch = (what, init) => real(String(what).startsWith("/") ? SERVER + what : what, init);
const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: "custom",
    logLevel: "error",
  }),
  load = (path: string) => server.ssrLoadModule(path);
const THREE = await import("three");
THREE.DefaultLoadingManager.setURLModifier((url) => (url.startsWith("/") ? SERVER + url : url));
const { CELL, floats, me, name } = await load("/src/base/core/runtime-globals.ts"),
  { pool } = await load("/src/play/player/water-lookup.ts"),
  { terrain } = await load("/src/place/ground/city-blocks/terrain.ts"),
  { deckAt, lay } = await load("/src/place/ground/bridges/bridge-decks.ts"),
  { folk } = await load("/src/life/people/crowd.ts"),
  { walks } = await load("/src/place/ground/roads/road-network.ts");
const bytes = (code: string) => Uint8Array.from(atob(code), (c) => c.charCodeAt(0)),
  blocks = new Map(),
  missing = new Set(),
  land = terrain(blocks, { posts: () => [], gone: () => false });
const bring = async (x: number, y: number, reach: number) => {
  const jobs = [];
  for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i += 1)
    for (let j = Math.floor((y - reach) / CELL); j <= Math.floor((y + reach) / CELL); j += 1)
      if (!blocks.has(name(i, j)) && !missing.has(name(i, j)))
        jobs.push(() =>
          fetch(`/tile/${i}/${j}`).then(async (r) => {
            if (!r.ok) {
              missing.add(name(i, j));
              return;
            }
            const d = await r.json();
            blocks.set(name(i, j), {
              i,
              j,
              n: d.n,
              ground: floats(d.ground),
              levels: d.levels ? floats(d.levels) : null,
              solid: bytes(d.solid),
              wet: pool(floats(d.pond ?? ""), floats(d.pondIndex ?? "")),
            });
          }),
        );
  while (jobs.length) await Promise.all(jobs.splice(0, 10).map((job) => job()));
};
const wet = (x: number, y: number) => land.at(x, y)?.wet?.(x, y) ?? null,
  afloat = (x: number, y: number) => wet(x, y) !== null && deckAt(x, y) === null;
for (const d of (await (await fetch("/bridges")).json()).decks) lay(d);
if (process.argv[2] === "scan") {
  const [x0, y0, far] = process.argv.slice(3).map(Number),
    spots = new Map();
  await bring(x0, y0, far);
  for (const [kind, , , , ...xy] of await walks())
    for (let k = 2; k < xy.length; k += 2) {
      const l = Math.hypot(xy[k] - xy[k - 2], xy[k + 1] - xy[k - 1]);
      for (let s = 0; s < l; s += 2) {
        const x = xy[k - 2] + ((xy[k] - xy[k - 2]) * s) / l,
          y = xy[k - 1] + ((xy[k + 1] - xy[k - 1]) * s) / l;
        if (Math.abs(x - x0) < far && Math.abs(y - y0) < far && afloat(x, y)) {
          const cell = `kind ${kind} ${Math.round(x / 60) * 60},${Math.round(y / 60) * 60}`;
          spots.set(cell, (spots.get(cell) ?? 0) + 2);
        }
      }
    }
  console.log(
    blocks.size,
    "blocks",
    [...spots]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .map(([k, m]) => `${k}: ${m} m`)
      .join("\n"),
  );
} else {
  let bad = 0;
  for (const [spot, [x, y]] of Object.entries(SPOTS)) {
    Object.assign(me, { x, y, lift: 0, look: 0, dream: false });
    await bring(x, y, 190);
    const crowd = await folk(new THREE.Scene(), { ...land, deck: deckAt, posts: () => [] }),
      seen = { people: 0, wet: 0 };
    for (let k = 0; k < (MINUTES * 60) / DT; k += 1) {
      crowd.step(DT);
      if (k % 5) continue;
      seen.people += crowd.people.length;
      seen.wet += crowd.people.filter((p: Person) => afloat(p.x, p.y)).length;
    }
    console.log(
      spot,
      `${(seen.people / (MINUTES * 120)).toFixed(0)} people on average, ${seen.wet} of ${seen.people} looks found one on the water`,
    );
    if (!seen.people || seen.wet) bad += 1;
  }
  process.exitCode = bad ? 1 : 0;
}
await server.close();
process.exit();
