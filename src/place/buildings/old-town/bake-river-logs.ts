import { readFileSync, writeFileSync } from "node:fs";
import { diceWide } from "../../../base/core/hash-noise.ts";
import { type Point, type Rings, within } from "../../../base/design/polygon-math.ts";
import { RAFT } from "./timber.ts";

interface Shape {
  z: number;
  areas: Rings;
}
interface Lines {
  flow: Point[];
  astray: number;
  booms: { ring: Point[]; full: number }[];
  rafts: { at: Point; turn: number; cribs: [number, number] }[];
}
const loaded = JSON.parse(readFileSync(`${process.argv[2]}/cache/water7.json`, "utf8")) as {
  pieces: [string, number][];
};
const pieces: Shape[] = loaded.pieces.map(([wkt, z]) => ({
  z,
  areas: [...wkt.matchAll(/\(([^()]+)\)/g)].map(([, ring]) =>
    ring.split(",").map((p) => p.trim().split(" ").map(Number) as Point),
  ),
}));
const river = pieces.filter(({ z }) => z && Math.abs(z - 41.55) < 0.02),
  level = (x: number, y: number): number | undefined => river.find(({ areas }) => within(areas, x, y))?.z;
const roll = diceWide(1893),
  tidy = (n: number): number => Math.round(n * 10) / 10;
const LINES: Lines = JSON.parse(readFileSync(new URL("./drift-lines.json", import.meta.url), "utf8"));
const flowAt = (x: number, y: number): number => {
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
const wet = (x: number, y: number, way: number, half: number): boolean =>
  [-1, -0.4, 0.4, 1].every((q) => level(x + Math.cos(way) * half * q, y + Math.sin(way) * half * q));
const lone = (x: number, y: number, loose: number): (number | undefined)[] => {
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
const booms: number[][] = [],
  logs: (number | undefined)[][] = [];
for (const { ring, full } of LINES.booms) {
  const chain: number[] = [],
    held: (number | undefined)[] = [],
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
const away: (number | undefined)[] = [];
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
writeFileSync(new URL("./bake-river-logs.json", import.meta.url), JSON.stringify({ booms, logs, rafts }));
console.log(
  "boom logs",
  booms.map((b) => b.length / 5),
  "logs",
  logs.map((l) => l.length / 6),
  "rafts",
  rafts.length,
);
