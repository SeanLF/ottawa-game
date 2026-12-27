// @ts-nocheck
/** Lays out the wood on the river below the falls about 1893 and writes drift.json: booms along the shores with the logs they hold, single logs that got away, and timber rafts put together again after the slides. The lines in LINES are drawn by hand; a log lies only on open water. Run it in web: node src/old/drift.ts <grow> */
import { readFileSync, writeFileSync } from "node:fs";
import { RAFT } from "./timber.ts";
import { within } from "../design/polygon.ts";

const pieces = JSON.parse(readFileSync(`${process.argv[2]}/cache/water7.json`, "utf8")).pieces.map(([wkt, z]) => ({
  z,
  areas: [...wkt.matchAll(/\(([^()]+)\)/g)].map(([, ring]) =>
    ring.split(",").map((p) => p.trim().split(" ").map(Number)),
  ),
}));
const river = pieces.filter(({ z }) => z && Math.abs(z - 41.55) < 0.02),
  level = (x, y) => river.find(({ areas }) => within(areas, x, y))?.z;
let seed = 1893;
const roll = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  },
  tidy = (n) => Math.round(n * 10) / 10;
/** full: how much of the water in the ring is wood. */
const LINES = JSON.parse(readFileSync(new URL("./drift-lines.json", import.meta.url), "utf8"));
const flowAt = (x, y) => {
  let best = 0,
    far = Infinity;
  LINES.flow.slice(1).forEach(([bx, by], k) => {
    const [ax, ay] = LINES.flow[k],
      d = Math.hypot((ax + bx) / 2 - x, (ay + by) / 2 - y);
    if (d < far) {
      far = d;
      best = Math.atan2(by - ay, bx - ax);
    }
  });
  return best;
};
const wet = (x, y, way, half) =>
  [-1, -0.4, 0.4, 1].every((q) => level(x + Math.cos(way) * half * q, y + Math.sin(way) * half * q));
const lone = (x, y, loose) => {
  const way = flowAt(x, y) + (roll() + roll() - 1) * loose,
    long = 4.6 + roll() * 2.8;
  return wet(x, y, way, long / 2 + 0.6)
    ? [
        tidy(x),
        tidy(y),
        level(x, y),
        Math.round((way * 180) / Math.PI),
        tidy(long),
        Math.round((0.17 + roll() * 0.13) * 100) / 100,
      ]
    : [];
};
const booms = [],
  logs = [];
for (const { ring, full } of LINES.booms) {
  const chain = [],
    held = [],
    path = [...ring, ring[0]];
  let rest = 0;
  path.slice(1).forEach(([bx, by], k) => {
    const [ax, ay] = path[k],
      l = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / l,
      uy = (by - ay) / l;
    for (; rest + 8.6 <= l; rest += 9.2) {
      const x = ax + ux * rest,
        y = ay + uy * rest;
      if (wet(x + ux * 4.3, y + uy * 4.3, Math.atan2(uy, ux), 4.3))
        chain.push(tidy(x), tidy(y), tidy(x + ux * 8.6), tidy(y + uy * 8.6), 41.55);
    }
    rest = Math.max(0, rest - l);
  });
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]),
    many = ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) * full) / 7;
  for (let k = 0; k < many; k += 1) {
    const x = Math.min(...xs) + roll() * (Math.max(...xs) - Math.min(...xs)),
      y = Math.min(...ys) + roll() * (Math.max(...ys) - Math.min(...ys));
    if (within([ring], x, y)) held.push(...lone(x, y, 0.35));
  }
  booms.push(chain);
  logs.push(held);
}
const away = [];
LINES.flow.slice(1).forEach(([bx, by], k) => {
  const [ax, ay] = LINES.flow[k],
    l = Math.hypot(bx - ax, by - ay);
  for (let n = 0; n < l * LINES.astray; n += 1) {
    const t = roll(),
      off = (roll() + roll() - 1) * 260;
    away.push(...lone(ax + (bx - ax) * t - ((by - ay) / l) * off, ay + (by - ay) * t + ((bx - ax) / l) * off, 0.9));
  }
});
booms.push([]);
logs.push(away);
const rafts = LINES.rafts.flatMap(({ at: [x, y], turn, cribs: [across, along] }) => {
  const c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180);
  return Array.from({ length: across * along }, (_, k) => {
    const u = ((k % along) - (along - 1) / 2) * (RAFT[0] + 0.5),
      v = (Math.floor(k / along) - (across - 1) / 2) * (RAFT[1] + 0.5);
    return {
      at: [tidy(x + u * c - v * s), tidy(y + u * s + v * c)],
      turn,
      z: level(x + u * c - v * s, y + u * s + v * c),
    };
  });
});
const dry = rafts.filter((r) => !r.z);
if (dry.length) throw new Error(`rafts on land: ${JSON.stringify(dry)}`);
writeFileSync(new URL("./drift.json", import.meta.url), JSON.stringify({ booms, logs, rafts }));
console.log(
  "boom logs",
  booms.map((b) => b.length / 5),
  "logs",
  logs.map((l) => l.length / 6),
  "rafts",
  rafts.length,
);
