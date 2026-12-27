import * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, patch } from "../core/core";
import { BOARD, IRON, OAK } from "../water/kinds.ts";
import { built } from "../water/stone.ts";
import { beam, heap, type Heap, type Spot } from "../water/sweep.ts";
import type { Net } from "./net.ts";
import { BED as CINDERS, FOOT, lines, type Tie } from "./railway.ts";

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
/** Everything that lies flat: cinders with sleepers in them, the open sleepers of a bridge, the rails and the planks of a crossing. `way` is the metres along, the metres to the left and which of them it is. */
const look = patch(
  new THREE.MeshStandardMaterial({ roughness: 0.95 }),
  "old-railway",
  "attribute vec3 way; varying vec3 vWay; varying vec2 vAtR;",
  "vWay = way; vAtR = vec2(position.x, -position.z);",
  "varying vec3 vWay; varying vec2 vAtR;",
  {
    color_fragment: `float pxR = length(fwidth(vAtR)) + 1e-4, offR = abs(vWay.y), tieR = vWay.x / 0.64, idR = floor(tieR), fR = fract(tieR), kindR = floor(vWay.z + 0.5), oneR = hash2(vec2(idR, 3.0)), endR = 1.24 + 0.10 * (oneR - 0.5);
float woodR = box1(0.31, 0.69, fR, pxR / 0.64 + 0.02) * (1.0 - smoothstep(endR, endR + 0.03 + pxR, offR)), thinR = 1.0 - smoothstep(0.12, 0.45, pxR);
vec3 sleeperR = mix(vec3(0.115, 0.088, 0.064), vec3(0.235, 0.200, 0.160), 0.55 * oneR + 0.45 * noise2(vec2(idR * 3.7 + vWay.y * 1.5, fR * 14.0)));
if (kindR < 0.5) { float mid = noise2(vAtR * 0.7), fine = mix(0.5, noise2(vAtR * 29.0) * 0.6 + noise2(vAtR * 67.0) * 0.4, 1.0 - smoothstep(0.02, 0.10, pxR)), weed = smoothstep(0.50, 0.68, fbm(vAtR * 0.32 + 9.0) + 0.16 * smoothstep(1.2, 2.4, offR)) * (0.35 + 0.65 * smoothstep(0.2, 1.5, abs(offR - 0.7)));
  vec3 c = mix(vec3(0.066, 0.059, 0.052), vec3(0.178, 0.158, 0.135), 0.45 * mid + 0.55 * fine); c = mix(c, mix(vec3(0.088, 0.120, 0.036), vec3(0.225, 0.215, 0.090), noise2(vAtR * 6.0)), weed * 0.8); diffuseColor.rgb = mix(c, sleeperR, woodR * mix(0.42, 0.86 - 0.45 * weed, thinR)); }
else if (kindR < 1.5) { if (woodR < 0.5 && pxR < 0.22) discard; diffuseColor.rgb = sleeperR * mix(0.55, 1.0, thinR); }
else if (kindR < 2.5) diffuseColor.rgb = vec3(0.30, 0.285, 0.27);
else if (kindR > 3.5) diffuseColor.rgb = vec3(0.115, 0.075, 0.052);
else { float bR = vWay.y / 0.23, seamR = 1.0 - box1(0.05, 0.95, fract(bR), pxR / 0.23 + 0.02); diffuseColor.rgb = mix(vec3(0.200, 0.168, 0.130), vec3(0.330, 0.285, 0.222), 0.5 * hash2(vec2(floor(bR), 5.0)) + 0.5 * noise2(vec2(vWay.x * 1.7, bR * 9.0))) * (1.0 - 0.7 * seamR); }
ploughed = kindR > 1.5 && kindR < 2.5 ? 1.0 : 0.25;`,
    roughnessmap_fragment: "if (kindR > 1.5 && kindR < 2.5) roughnessFactor = 0.42;",
  },
);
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
/** A strip from one place to the next, from `u` to `v` metres on its left, each end of it with a height under the rails. */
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
/** The posts under a line that is higher than the ground: a cap, four legs, the outer two set wide, and two boards across. */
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
/** The railways of 1893, block by block: bed, sleepers and rails on the ground, posts or iron girders where they cross a hollow or water. */
export const tracks = (scene: THREE.Scene, { near }: Pick<Net, "near">) => {
  const up = new Map<Block, THREE.Mesh[]>();
  const lift = (block: Block): void => {
    for (const m of up.get(block) ?? []) {
      scene.remove(m);
      m.geometry.dispose();
    }
    up.delete(block);
  };
  /** `ground` is the one of the 1890s, `wet` the height of the water of today. */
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
