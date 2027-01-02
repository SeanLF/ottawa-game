import * as THREE from "three";
import type { Post, Topped } from "../../../base/core/body-collision.ts";
import { along, type Spot as Flat } from "../../ground/bridges/ribbon-geometry.ts";
import { BOTH, beam, face, heap, type Spot, WARM } from "../../nature/water/extruded-banks.ts";
import { built } from "../../nature/water/shore-meshes.ts";
import { IRON, SLAB, WHITE } from "../../nature/water/surface-codes.ts";
import { dots } from "../courts/court-meshes.ts";
import { drape, flat, LIFT, paint, sheet, stripe, surface } from "../courts/court-surface.ts";
import courts from "../courts/courts.json" with { type: "json" };
import { hang, hung, netting } from "../courts/netting.ts";
import { boxOf } from "../rinks/ice-sheets.ts";
import { post } from "../rinks/rink-meshes.ts";
import { diamond, fit, isDiamond, marks, type Place, type Point } from "./pitch-lines.ts";
import rules from "./pitches.json" with { type: "json" };

type Height = (x: number, y: number) => number | null;
export interface Made {
  group: THREE.Group;
  box: [number, number, number, number];
  posts: Topped<Post>[];
  nets: Topped<Post>[];
  spare: THREE.Object3D | null;
}
const GOAL = [0.12, 0.006, 1],
  CHAIN = [0.09, 0.006, 0.45];
const colour = ([r, g, b]: number[]): THREE.Color =>
  new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export const build = (place: Place, height: Height): Made | null => {
  const {
      sport,
      at: [mx, my],
      turn,
      size: [long, wide],
      posts: kind,
    } = place,
    c = Math.cos(turn),
    s = Math.sin(turn);
  const spot = (u: number, v: number): Point => [mx + u * c - v * s, my + u * s + v * c];
  const corner = isDiamond(sport)
      ? [
          [-3, 0],
          [long, 0],
          [long, long],
          [long, -long],
        ]
      : [
          [-long / 2, -wide / 2],
          [long / 2, -wide / 2],
          [long / 2, wide / 2],
          [-long / 2, wide / 2],
        ],
    ring = corner.map(([u, v]) => spot(u, v));
  const base = height(mx, my);
  if (base === null || ring.some(([x, y]) => height(x, y) === null)) return null;
  const z = (x: number, y: number) => height(x, y) ?? base,
    P = (u: number, v: number, up: number): Spot => {
      const [x, y] = spot(u, v);
      return [x, y, z(x, y) + up];
    };
  const level = flat(height),
    S = { at: [] as number[], tone: [] as number[], later: [] as number[], index: [] as number[] },
    L = { at: [] as number[], tone: [] as number[], lie: [] as number[], index: [] as number[] };
  const h = heap(),
    n = netting(),
    posts: Topped<Post>[] = [],
    nets: Topped<Post>[] = [];
  let whole = true;
  const lay = (shape: Point[], tone: number[], up = LIFT) => {
    const t = colour(tone).toArray();
    for (const k of THREE.ShapeUtils.triangulateShape(
      shape.map(([x, y]) => new THREE.Vector2(x, y)),
      [],
    ))
      for (const part of along(k.map((i) => shape[i] as Flat)))
        whole =
          drape(level, part, S, up, () => {
            S.tone.push(...t);
            S.later.push(...t);
          }) && whole;
  };
  const taped = ([a, b]: Point[], w: number, tone: number[]) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      ux = (((b[0] - a[0]) / l) * w) / 2,
      uy = (((b[1] - a[1]) / l) * w) / 2;
    lay(
      [
        spot(a[0] - ux + uy, a[1] - uy - ux),
        spot(b[0] + ux + uy, b[1] + uy - ux),
        spot(b[0] + ux - uy, b[1] + uy + ux),
        spot(a[0] - ux - uy, a[1] - uy + ux),
      ],
      tone,
      LIFT + 0.015,
    );
  };
  const lines = () => marks(place).flatMap(({ at, wide: w }) => at.slice(1).map((b, k) => ({ ends: [at[k], b], w })));
  const upright = (u: number, v: number, thick: number, tall: number, mat = IRON) => {
    const [x, y, low] = P(u, v, 0);
    post(h, [x, y, low - 0.2], thick, tall + 0.2, mat, BOTH);
    posts.push({ x, y, r: thick / 2 + 0.04, tall });
  };
  const bar = (a: Spot, b: Spot, thick: number, mat = WHITE, show = BOTH) => beam(h, a, b, thick, thick, mat, -9, show);
  const sheer = (p: [Spot, Spot, Spot, Spot], across: number, up: number, knit: number[], show: number) =>
    hang(
      n,
      p,
      [
        [0, 0],
        [across, 0],
        [across, up],
        [0, up],
      ],
      knit,
      show,
    );

  const goal = (end: number, tall: number) => {
    const [l, w] = fit(place),
      gw = Math.min(7.32, Math.max(3, w * 0.2)),
      gh = Math.min(2.44, Math.max(1.5, gw / 3)),
      deep = Math.min(2, gw * 0.3),
      u = (end * l) / 2,
      back = u + end * deep,
      top = u + end * deep * 0.55,
      a = -gw / 2,
      b = gw / 2;
    for (const v of [a, b]) {
      const [x, y, low] = P(u, v, 0);
      post(h, [x, y, low - 0.2], 0.12, Math.max(gh, tall) + 0.2, WHITE, BOTH);
      posts.push({ x, y, r: 0.1, tall: Math.max(gh, tall) });
      bar(P(u, v, gh - 0.06), P(top, v, gh - 0.06), 0.05);
      bar(P(top, v, gh - 0.06), P(back, v, 0.02), 0.05);
      bar(P(u, v, 0.02), P(back, v, 0.02), 0.05);
      sheer([P(u, v, 0), P(back, v, 0), P(top, v, gh), P(u, v, gh)], deep, gh, GOAL, WARM);
    }
    bar(P(u, a, gh - 0.06), P(u, b, gh - 0.06), 0.1);
    bar(P(back, a, 0.02), P(back, b, 0.02), 0.05);
    sheer([P(back, a, 0), P(back, b, 0), P(top, b, gh), P(top, a, gh)], gw, gh, GOAL, WARM);
    sheer([P(u, a, gh), P(u, b, gh), P(top, b, gh), P(top, a, gh)], gw, deep, GOAL, WARM);
    nets.push(...dots(spot(back, a), spot(back, b), 0.4, 0.12, () => gh));
  };
  const uprights = (end: number) => {
    const [l] = fit(place),
      u = (end * l) / 2,
      v = 2.82;
    for (const side of [-v, v]) upright(u, side, 0.14, 9, WHITE);
    bar(P(u, -v, 3.05), P(u, v, 3.05), 0.12);
  };
  const hoop = (end: number) => {
    const [l] = fit(place),
      k = l / (place.half ? 14 : 28),
      stem = end * (l / 2 + 0.3 * k),
      board = end * (l / 2 - 1.2 * k),
      rim = board - end * 0.38,
      ground = P(stem, 0, 0)[2],
      at = (u: number, v: number, up: number): Spot => {
        const [x, y] = spot(u, v);
        return [x, y, ground + up];
      };
    upright(stem, 0, 0.14, 3.4);
    bar(at(stem, 0, 3.25), at(board + end * 0.04, 0, 3.25), 0.09, IRON);
    beam(h, at(board, -0.9, 2.9), at(board, 0.9, 2.9), 0.05, 1.05, WHITE, -9, BOTH);
    const hoopAt = (i: number, r: number, up: number) =>
      at(rim + Math.cos((i * Math.PI) / 5) * r, Math.sin((i * Math.PI) / 5) * r, up);
    for (let i = 0; i < 10; i += 1) {
      bar(hoopAt(i, 0.23, 3.03), hoopAt(i + 1, 0.23, 3.03), 0.03, IRON);
      if (i % 2 === 0) bar(hoopAt(i, 0.22, 3.04), hoopAt(i + 1, 0.14, 2.62), 0.012, WHITE, WARM);
    }
    bar(at(board, 0, 3.03), at(rim + end * 0.23, 0, 3.03), 0.05, IRON);
  };
  const screen = (from: Point, to: Point, tall: number) => {
    const l = Math.hypot(to[0] - from[0], to[1] - from[1]),
      many = Math.max(1, Math.round(l / 2.4)),
      at = (k: number): Point => [from[0] + ((to[0] - from[0]) * k) / many, from[1] + ((to[1] - from[1]) * k) / many];
    for (let k = 0; k <= many; k += 1) {
      const [u, v] = at(k),
        [x, y, low] = P(u, v, 0);
      post(h, [x, y, low - 0.2], 0.09, tall + 0.2, IRON, BOTH);
    }
    for (let k = 0; k < many; k += 1) {
      const a = at(k),
        b = at(k + 1);
      sheer([P(...a, 0), P(...b, 0), P(...b, tall), P(...a, tall)], l / many, tall, CHAIN, BOTH);
      for (const up of [0.05, tall - 0.05]) bar(P(...a, up), P(...b, up), 0.05, IRON);
    }
    posts.push(...dots(spot(...from), spot(...to), 0.35, 0.12, () => tall));
  };

  if (sport === "basketball" || sport === "skate") lay(ring, rules.tones.asphalt);
  if (sport === "basketball") for (const end of place.half ? [1] : [-1, 1]) hoop(end);
  if (sport === "soccer" || sport === "football") {
    for (const end of [-1, 1]) {
      if (kind === "soccer" || kind === "combo") goal(end, kind === "combo" ? 7 : 0);
      if (kind === "football") uprights(end);
      if (kind === "combo") {
        const [l, w] = fit(place),
          gw = Math.min(7.32, Math.max(3, w * 0.2));
        bar(P((end * l) / 2, -gw / 2, 3.05), P((end * l) / 2, gw / 2, 3.05), 0.1);
      }
    }
  }
  if (sport === "volleyball") {
    lay(ring, rules.tones.sand);
    for (const { ends, w } of lines()) taped(ends, w, rules.tones.tape);
    const [, w] = fit(place);
    for (const side of [-1, 1]) upright(0, side * (w / 2 + 0.5), 0.1, 2.55);
  }
  if (isDiamond(sport)) {
    const { home, reach, base: b } = diamond(place),
      r = Math.min(b * 1.5, reach),
      fan = Array.from({ length: 13 }, (_, k) => {
        const a = Math.PI * (k / 24 - 0.25);
        return spot(home + Math.cos(a) * r, Math.sin(a) * r);
      });
    lay([spot(home, 0), ...fan], rules.tones.clay);
    lay(
      Array.from({ length: 13 }, (_, k) => {
        const a = Math.PI * (0.25 + k / 8);
        return spot(home + Math.cos(a) * 2.5, Math.sin(a) * 2.5);
      }).concat([spot(home, 0)]),
      rules.tones.clay,
    );
    for (const { ends, w } of lines()) taped(ends, w, rules.tones.line);
    const back = home - 3;
    screen([back, -2.25], [back, 2.25], 4);
    for (const side of [-1, 1]) screen([back, side * 2.25], [back + 2.8, side * 5.05], 3);
  }
  if (sport === "skate") {
    const run = Math.min(2.4, long * 0.2),
      half = Math.min(3, wide * 0.5) / 2;
    for (const end of [-1, 1]) {
      const low = end * (long / 2 - 0.5 - run),
        high = end * (long / 2 - 0.5),
        a = P(low, -half, 0.01),
        b = P(low, half, 0.01),
        t = P(high, -half, 0.6),
        v = P(high, half, 0.6),
        d = P(high, -half, 0),
        e = P(high, half, 0),
        look: [number, number][] = [
          [0, 0],
          [2 * half, 0],
          [2 * half, run],
          [0, run],
        ];
      face(h, [a, b, v, t], look, SLAB, -9, BOTH);
      face(h, [d, e, v, t], look, SLAB, -9, BOTH);
      face(h, [a, d, t], look.slice(0, 3), SLAB, -9, BOTH);
      face(h, [b, e, v], look.slice(0, 3), SLAB, -9, BOTH);
      posts.push(
        ...dots(spot((low + high) / 2, -half), spot((low + high) / 2, half), 0.6, run / 2, () => 0.6).map((p) => ({
          ...p,
          low: true,
        })),
      );
    }
    const rail = Math.min(4, long * 0.35) / 2;
    bar(P(-rail, 0, 0.35), P(rail, 0, 0.35), 0.07, IRON);
    for (const u of [-rail + 0.3, rail - 0.3]) bar(P(u, 0, -0.05), P(u, 0, 0.38), 0.07, IRON);
  }
  if (sport === "basketball" || sport === "soccer" || sport === "football") {
    const worn = sport === "basketball" ? courts.tones.line : rules.tones.worn;
    for (const { at, wide: w } of marks(place)) whole = stripe(level, L, spot, at, w, colour(worn)) && whole;
  }
  if (!whole) return null;
  const group = new THREE.Group(),
    cloth = hung(n);
  if (S.index.length)
    group.add(
      sheet(
        S,
        [
          ["tone", S.tone, 3],
          ["later", S.later, 3],
        ],
        surface,
        3,
      ),
    );
  if (L.index.length)
    group.add(
      sheet(
        L,
        [
          ["tone", L.tone, 3],
          ["lie", L.lie, 3],
        ],
        paint,
        5,
      ),
    );
  const solid = h.index.length ? built(h) : null;
  if (solid) group.add(solid);
  if (cloth) group.add(cloth);
  const [x0, y0, x1, y1] = boxOf(ring);
  return { group, box: [x0 - 3, y0 - 3, x1 + 3, y1 + 3], posts, nets, spare: sport === "volleyball" ? solid : null };
};
