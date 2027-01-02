import * as THREE from "three";
import {
  attribute,
  float,
  fwidth,
  max,
  min,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  varying,
  vec3,
} from "three/tsl";
import { sineNode } from "../../../base/core/hash-noise.ts";
import { CELL } from "../../../base/core/runtime-globals.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { beam, type Heap, heap, type Spot } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { BOARD, IRON, OAK } from "../../nature/water/surface-codes.ts";
import { BED as CINDERS, FOOT, lines, type Tie } from "./railway-layout.ts";
import type { Net } from "./street-net.ts";

type Height = (x: number, y: number) => number | null;
const GAUGE = 0.7175,
  HEAD = 0.036,
  SLEEPER = 0.14,
  BED = 0,
  DECK = 1,
  STEEL = 2,
  PLANKS = 3,
  RUST = 4,
  HANGS = 0.9,
  POSTS = 5,
  CANAL = 60,
  SPLIT = 2.6;
const look = new Surface("old railway", () => {
  const way = varying(attribute<"vec3">("way", "vec3")),
    kind = way.z.add(0.5).floor(),
    s = way.x,
    off = way.y.abs(),
    px = max(fwidth(way.x), fwidth(way.y)).add(0.0001),
    world = positionWorld.xz,
    nSlow = mx_noise_float(world.mul(0.7)).mul(0.5).add(0.5),
    nFine = mx_noise_float(world.mul(29)).mul(0.5).add(0.5),
    tie = s.div(0.64),
    tieId = tie.floor(),
    tieF = tie.fract(),
    tieSeed = sineNode(tieId.mul(127.1).add(3).mul(311.7)),
    tieBand = smoothstep(0.29, 0.33, tieF).mul(smoothstep(0.71, 0.67, tieF)),
    woodR = tieBand.mul(smoothstep(1.34, 1.2, off)),
    sleep = mix(vec3(0.115, 0.088, 0.064), vec3(0.235, 0.2, 0.16), tieSeed.mul(0.55).add(nFine.mul(0.45))),
    thin = smoothstep(0.45, 0.12, px),
    weed = smoothstep(0.5, 0.68, nSlow.add(smoothstep(1.2, 2.4, off).mul(0.16))).mul(
      smoothstep(0.2, 1.5, off.sub(0.7).abs()).mul(0.65).add(0.35),
    ),
    ballast = mix(vec3(0.066, 0.059, 0.052), vec3(0.178, 0.158, 0.135), nSlow.mul(0.45).add(nFine.mul(0.55))),
    green = mix(vec3(0.088, 0.12, 0.036), vec3(0.225, 0.215, 0.09), nSlow),
    bed = mix(mix(ballast, green, weed.mul(0.8)), sleep, woodR.mul(0.8)),
    deck = sleep.mul(mix(float(0.55), float(1), thin)),
    plankX = off.div(0.23),
    plankId = plankX.floor(),
    plankF = plankX.fract(),
    edge = min(plankF, float(1).sub(plankF)),
    seam = smoothstep(0.07, 0.02, edge),
    plankSeed = sineNode(plankId.mul(127.1).add(5).mul(311.7)),
    plank = mix(vec3(0.2, 0.168, 0.13), vec3(0.33, 0.285, 0.222), plankSeed.mul(0.5).add(nFine.mul(0.5))).mul(
      seam.mul(-0.7).add(1),
    ),
    steel = kind.sub(2).abs().lessThan(0.5),
    base = kind
      .lessThan(0.5)
      .select(
        bed,
        kind
          .lessThan(1.5)
          .select(
            deck,
            kind
              .lessThan(2.5)
              .select(vec3(0.3, 0.285, 0.27), kind.lessThan(3.5).select(plank, vec3(0.115, 0.075, 0.052))),
          ),
      ),
    hole = kind.sub(1).abs().lessThan(0.5).and(woodR.lessThan(0.5)).and(px.lessThan(0.22)).select(float(0), float(1));
  return {
    look: "gravel",
    pixel: base,
    rough: steel.select(float(0.42), float(0.95)),
    hole,
  };
});
const between = (a: Tie, b: Tie, t: number): Tie => {
  const m = (p: number, q: number): number => p + (q - p) * t;
  return { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), nx: m(a.nx, b.nx), ny: m(a.ny, b.ny), s: m(a.s, b.s) };
};
interface Flat {
  at: number[];
  up: number[];
  way: number[];
  index: number[];
}
const strip = (f: Flat, a: Tie, b: Tie, [u, uz]: readonly number[], [v, vz]: readonly number[], kind: number): void => {
  const o = f.at.length / 3,
    l = Math.hypot(v - u, vz - uz) || 1,
    lean = -(vz - uz) / l,
    rise = (v - u) / l;
  for (const [p, off, z] of [
    [a, u, uz],
    [b, u, uz],
    [b, v, vz],
    [a, v, vz],
  ] as const) {
    f.at.push(p.x + p.nx * off, p.z + z, -(p.y + p.ny * off));
    f.up.push(p.nx * lean, rise, -p.ny * lean);
    f.way.push(p.s, off, kind);
  }
  f.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
const at = (p: Tie, off: number, z: number, on = 0): Spot => [
  p.x + p.nx * off + p.ny * on,
  p.y + p.ny * off - p.nx * on,
  z,
];
const bent = (h: Heap, p: Tie, low: (off: number) => number, level: number): void => {
  const top = p.z - SLEEPER - 0.62;
  beam(h, at(p, -1.9, top), at(p, 1.9, top), 0.32, 0.3, OAK, level);
  for (const side of [-1, 1])
    for (const [head, lean] of [
      [0.62, 0],
      [1.6, 0.16],
    ]) {
      const foot = low(side * head) - 0.4,
        high = top - foot,
        out = side * (head + lean * high);
      if (high < 0.2) continue;
      const [a, b] = [at(p, out, foot, -0.15), at(p, side * head, top, -0.15)],
        [c, d] = [at(p, out, foot, 0.15), at(p, side * head, top, 0.15)],
        n = Math.max(1, Math.ceil(high / 2.5));
      if (!lean) beam(h, a, c, 0.3, high, OAK, level);
      else
        for (let k = 0; k < n; k += 1) {
          const m = (q: Spot, r: Spot): Spot => [0, 1, 2].map((e) => q[e] + ((r[e] - q[e]) * (k + 0.5)) / n) as Spot,
            [e, g] = [m(a, b), m(c, d)],
            tall = high / n + 0.04;
          beam(h, [e[0], e[1], e[2] - tall / 2], [g[0], g[1], g[2] - tall / 2], 0.32, tall, OAK, level);
        }
    }
  const foot = Math.max(low(-1.6), low(1.6)),
    high = top - foot;
  if (high > 1.8)
    for (const side of [-1, 1])
      beam(
        h,
        at(p, side * (1.6 + 0.16 * high * 0.9), foot + high * 0.1, side * 0.2),
        at(p, -side * 1.6, top - 0.25, side * 0.2),
        0.07,
        0.24,
        BOARD,
        level,
      );
};
export const tracks = (scene: THREE.Scene, { near }: Pick<Net, "near">) => {
  const up = new Map<Block, THREE.Mesh[]>();
  const lift = (block: Block): void => {
    for (const m of up.get(block) ?? []) {
      scene.remove(m);
      m.geometry.dispose();
    }
    up.delete(block);
  };
  const lay = (block: Block, ground: Height, wet: Height): void => {
    lift(block);
    const f: Flat = { at: [], up: [], way: [], index: [] },
      h = heap(),
      here = (x: number, y: number): boolean => Math.floor(x / CELL) === block.i && Math.floor(y / CELL) === block.j;
    lines.forEach((line, n) => {
      const over = (n % 5) * 0.004;
      for (let k = 1; k < line.length; k += 1) {
        const [a, b] = [line[k - 1], line[k]];
        if (!here((a.x + b.x) / 2, (a.y + b.y) / 2)) continue;
        const parts = Math.max(1, Math.round((b.s - a.s) / SPLIT)),
          stops = Array.from({ length: parts + 1 }, (_, q) => between(a, b, q / parts)),
          hangs = stops.map((p) => {
            const z = ground(p.x, p.y);
            return z !== null && p.z - z > HANGS;
          });
        for (const side of [-GAUGE, GAUGE])
          for (const [p, q, kind] of [
            [[side - HEAD, 0], [side + HEAD, 0], STEEL],
            [[side - HEAD - 0.012, -SLEEPER], [side - HEAD, 0], RUST],
            [[side + HEAD, 0], [side + HEAD + 0.012, -SLEEPER], RUST],
          ] as const)
            strip(f, a, b, p, q, kind);
        for (let q = 0; q < parts; q += 1) {
          const [p, r] = [stops[q], stops[q + 1]];
          if (hangs[q] || hangs[q + 1]) {
            strip(f, p, r, [-1.7, -SLEEPER + over], [1.7, -SLEEPER + over], DECK);
            const water = wet(p.x, p.y),
              level = water ?? (ground(p.x, p.y) ?? p.z) - 6;
            if (water !== null && water > CANAL)
              for (const side of [-2.25, 2.25]) {
                beam(h, at(p, side, p.z - 1.0), at(r, side, r.z - 1.0), 0.06, 1.7, IRON, level);
                for (const z of [-1.0, 0.66])
                  beam(h, at(p, side, p.z + z), at(r, side, r.z + z), 0.34, 0.06, IRON, level);
              }
            else
              for (const side of [-GAUGE, GAUGE])
                beam(h, at(p, side, p.z - SLEEPER - 0.34), at(r, side, r.z - SLEEPER - 0.34), 0.28, 0.32, OAK, level);
            if (
              hangs[q] &&
              Math.floor(p.s / POSTS) !== Math.floor(r.s / POSTS) &&
              !(water !== null && water > CANAL) &&
              (near(p.x, p.y)?.off ?? 9) > 0.5
            )
              bent(h, p, (off) => ground(p.x + p.nx * off, p.y + p.ny * off) ?? p.z - 3, level);
            continue;
          }
          strip(f, p, r, [-1.5, -SLEEPER - 0.02 + over], [1.5, -SLEEPER - 0.02 + over], BED);
          strip(f, p, r, [-CINDERS, -FOOT - 0.16], [-1.5, -SLEEPER - 0.02 + over], BED);
          strip(f, p, r, [1.5, -SLEEPER - 0.02 + over], [CINDERS, -FOOT - 0.16], BED);
          if ((near((p.x + r.x) / 2, (p.y + r.y) / 2)?.off ?? 9) < 0)
            for (const [u, v] of [
              [-1.75, -GAUGE - 0.08],
              [-GAUGE + 0.09, GAUGE - 0.09],
              [GAUGE + 0.08, 1.75],
            ])
              strip(f, p, r, [u, -0.02], [v, -0.02], PLANKS);
        }
      }
    });
    if (!f.index.length) return;
    const g = new THREE.BufferGeometry().setIndex(f.index),
      m = new THREE.Mesh(g, look);
    for (const [name, list] of [
      ["position", f.at],
      ["normal", f.up],
      ["way", f.way],
    ] as const)
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    Object.assign(m, { name: "old railway", receiveShadow: true });
    up.set(block, h.index.length ? [m, Object.assign(built(h), { name: "old trestle" })] : [m]);
    scene.add(...(up.get(block) ?? []));
  };
  return { lay, lift };
};
