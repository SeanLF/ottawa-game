// @ts-nocheck
import { existsSync, readFileSync } from "node:fs";
import { rolldown } from "rolldown";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  GROW = new URL("../builder/", import.meta.url),
  WAYS = 250,
  WALK = 4;
const none = { getItem: () => null, setItem() {}, removeItem() {} },
  fetched = globalThis.fetch;
const blank = () =>
  new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => "" : k === "style" || k === "dataset" ? {} : blank()),
    apply: () => blank(),
    set: () => true,
  });
Object.assign(globalThis, {
  location: { search: "", hash: "", pathname: "/", origin: CITY },
  sessionStorage: none,
  localStorage: none,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  document: blank(),
  window: globalThis,
  addEventListener() {},
  innerWidth: 1440,
  innerHeight: 810,
  devicePixelRatio: 1,
  fetch: (path, more) => fetched(String(path).startsWith("/") ? CITY + path : path, more),
});
const entry =
  [
    "places:planOf",
    "../landing:landing,shut",
    "../far/pieces:pieces,standing",
    "../city/sourced:sourced",
    "../inside/lanes:spotOf",
  ]
    .map((l) => l.split(":"))
    .map(([from, names]) => `export { ${names} } from "./src/interface/hud/${from}";`)
    .join("\n") +
  '\nexport { default as known } from "./src/interface/hud/known-places.json";\nexport { default as sizes } from "./src/place/buildings/interiors/doors.json";';
const root = new URL("..", import.meta.url).pathname,
  looks = /\.(css|glsl|webp|png|woff2)(\?.*)?$|\?(worker|url)/;
const bundle = await rolldown({
  input: "entry",
  cwd: root,
  platform: "node",
  tsconfig: `${root}tsconfig.json`,
  plugins: [
    {
      name: "entry",
      resolveId: (id) => (id === "entry" ? `${root}entry.ts` : looks.test(id) ? "\0blank" : null),
      load: (id) => (id === `${root}entry.ts` ? entry : id === "\0blank" ? "export default ''" : null),
    },
  ],
});
const {
    output: [{ code }],
  } = await bundle.generate({ format: "esm", codeSplitting: false }),
  page = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`),
  get = async (path) => (await fetch(path)).json();

const version = /cache\/(t\d+)_/.exec(readFileSync(new URL("tile.py", GROW), "utf8"))?.[1],
  blocks = new Map(),
  tiles = new Map();
for (let i = -23; i <= 24; i += 1)
  for (let j = -24; j <= 24; j += 1) {
    const file = new URL(`cache/${version}_${i}_${j}.json`, GROW);
    if (!existsSync(file)) continue;
    const { solid, signs = [] } = JSON.parse(readFileSync(file, "utf8"));
    blocks.set(`${i},${j}`, Buffer.from(solid, "base64"));
    tiles.set(`${i},${j}`, { i, j, signs });
  }
const index = get("/models/far/pieces.json"),
  far = page.pieces(
    "near",
    index.then((d) => d.near),
    Infinity,
    () => {},
    () => {},
  );
await far.known;
while (far.step(0, 0)) await new Promise((done) => setTimeout(done, 1));
const roof = page.standing(far.at),
  solid = (x, y) => {
    const i = Math.floor(x / 128),
      j = Math.floor(y / 128),
      block = blocks.get(`${i},${j}`),
      k = Math.floor(y - j * 128) * 128 + Math.floor(x - i * 128);
    return block ? ((block[k >> 3] >> (7 - (k & 7))) & 1) === 1 : !page.sourced(i, j) && roof(x, y) > 0;
  };
const [plan, roads, names, marks] = await Promise.all(
    ["/indoor", "/names", "/models/finds-names-2.json", "/models/index.json"].map(get),
  ),
  doors = plan.doors.map((door) => ({ door })),
  away = (d, x, y) => Math.hypot(d.door.at[0] - x, d.door.at[1] - y);
const mall = {
  plan,
  nearest: (x, y) => doors.reduce((a, b) => (away(b, x, y) < away(a, x, y) ? b : a)),
  outside: (l, out) => page.spotOf(l.door, 0, page.sizes.front + out),
};
const world = {
  me: { x: 0, y: 0, look: 0, tilt: 0, lift: 0, dream: 0, indoors: null },
  tiles,
  busy: new Map(),
  decks: [],
  solid,
  there: () => true,
  clearSpot: (x, y) => page.landing(solid, x, y),
  roads: () => roads,
  mall: () => mall,
  enter() {},
};
const lines = names.flatMap((r) =>
  (r[6] ?? []).map((line) => {
    const x = line.filter((_, k) => k % 2 === 0),
      y = line.filter((_, k) => k % 2);
    return {
      line,
      west: Math.min(...x) - WAYS,
      east: Math.max(...x) + WAYS,
      south: Math.min(...y) - WAYS,
      north: Math.max(...y) + WAYS,
    };
  }),
);
const ways = (x, y) => lines.flatMap((l) => (x > l.west && x < l.east && y > l.south && y < l.north ? [l.line] : [])),
  largest = [...marks.reduce((m, k) => (k.r > (m.get(k.name)?.r ?? 0) ? m.set(k.name, k) : m), new Map()).values()];
const rows = [
    ...page.known.map((k) => [k.name, k.also, "landmark", ...k.at]),
    ...largest.map((m) => [m.name, "", "landmark", m.mx, m.my]),
    ...names,
  ],
  bad = [],
  blocked = [];
for (const [name, , kind, x, y, , street] of rows) {
  const plan = page.planOf(world, largest, {
      name,
      kind,
      x,
      y,
      far: 0,
      ...(street ? { lines: street } : { ways: ways(x, y) }),
    }),
    spot = plan.spot(),
    to = plan.towards?.(spot),
    long = to ? Math.hypot(to.x - spot.x, to.y - spot.y) : 0,
    line = `${kind} ${name} ${x},${y} -> ${Math.round(spot.x)},${Math.round(spot.y)}`;
  if (page.shut(solid, spot.x, spot.y)) bad.push(line);
  if (street || kind === "area" || kind === "landmark") continue;
  let hit = false,
    gap = 0,
    most = 0;
  for (let d = 0; d < long; d += 1) {
    const wall = solid(spot.x + ((to.x - spot.x) * d) / long, spot.y + ((to.y - spot.y) * d) / long);
    hit ||= wall;
    gap = wall ? 0 : hit ? gap + 1 : 0;
    most = Math.max(most, gap);
  }
  if (most > WALK) blocked.push(line);
}
console.log(`${blocks.size} blocks (${version}), ${far.all.size} pieces of far houses, ${rows.length} names`);
console.log(
  `${bad.length ? "BAD" : "ok "} in a building or closed in: ${bad.length}`,
  ...bad.slice(0, 10).map((l) => `\n     ${l}`),
);
console.log(`     another building before it: ${blocked.length}`, ...blocked.slice(0, 5).map((l) => `\n     ${l}`));
process.exit(bad.length ? 1 : 0);
