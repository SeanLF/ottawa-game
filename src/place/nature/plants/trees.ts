import * as THREE from "three";
import shapes from "../../../../public/trees/shapes.json" with { type: "json" };
import { hash, smooth } from "../../../base/core/hash-noise.ts";
import { once } from "../../../base/core/load-once.ts";
import { CELL, HALF, uni } from "../../../base/core/runtime-globals.ts";
import { sameAsBefore } from "../../../base/core/unchanged-check.ts";
import type { Pixels } from "../../../base/drawing/pixels.ts";
import rules from "../../../base/drawing/screen-size-limits.json" with { type: "json" };
import { drawnHigh, shareOf } from "../../../base/drawing/screen-size-limits.ts";
import { dreamed, edgeParts } from "../../../base/drawing/wave.ts";
import { leavesOf } from "./bare-trees.ts";
import { type Drift, lows, underfoot } from "./ground-cover.ts";
import { type Bed, ROW } from "./plant-beds.ts";
import { bushes, type Plot, tend } from "./shrubs.ts";
import { liftOf, MARK, underOf } from "./tree-bases.ts";
import { type Beds, FAR, NEAR, stand, THIN } from "./tree-beds.ts";
import { forms, slotOf, table } from "./tree-forms.ts";
import { crownOf, KINDS, type Kind } from "./tree-kinds.ts";

const evergreen = (slot: number): boolean => table.forms[forms[slot % forms.length]].evergreen > 0;
const SPRUCE = KINDS.indexOf("spruce");
export interface Grove {
  rows: Float32Array;
  type: Uint8Array;
  count: number;
  x: number;
  y: number;
  z: number;
  low: Drift | null;
  plot: Plot | null;
  bank?: Plot;
}

const pick = (x: number, y: number, high: number, wide: number, shore: number, road: number): Kind => {
  const one = hash(x * 1.7, y * 1.3),
    grove = smooth(x / 46 + 9, y / 46),
    other = smooth(x / 60, y / 60 + 31),
    lean = high / wide / 2,
    row = smooth(x / 90 + 50, y / 90);
  if (shore < 6.5 && high > 5.5 && one < 0.6) return "willow";
  if (high < 5) return one < 0.5 ? "bloom" : one < 0.8 ? "locust" : "maple";
  if (road < 7)
    return row < 0.35
      ? one < 0.8
        ? "locust"
        : "maple"
      : row < 0.55
        ? one < 0.8
          ? "linden"
          : "elm"
        : one < 0.75
          ? "maple"
          : "linden";
  if (grove > 0.72) return one < 0.7 ? "spruce" : "birch";
  if (other > 0.7) return one < 0.6 ? "birch" : "maple";
  if (lean < 1.42) return one < 0.4 ? "oak" : one < 0.7 ? "elm" : "maple";
  return one < 0.36
    ? "maple"
    : one < 0.52
      ? "oak"
      : one < 0.7
        ? "linden"
        : one < 0.8
          ? "locust"
          : one < 0.88
            ? "birch"
            : one < 0.95
              ? "elm"
              : "spruce";
};
export const edgesOf = ({ data: d, width: w, height: h }: Pixels) => {
  const lawn = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k += 1) lawn[k] = Math.max(0, 128 - Math.max(d[k * 4], d[k * 4 + 1], d[k * 4 + 2] + 6));
  return {
    edges: (x: number, y: number) => {
      const o =
        (Math.max(0, Math.min(h - 1, Math.floor((y / CELL) * h))) * w +
          Math.max(0, Math.min(w - 1, Math.floor((x / CELL) * w)))) *
        4;
      return [-(d[o] / 255 - 0.502) * 15.94, -(d[o + 2] / 255 - 0.502) * 15.94];
    },
    lawn,
    w,
  };
};
const TURN = Math.PI * 2,
  LEAN = 7.5;
const overWater = (x: number, y: number, shore: (x: number, y: number) => number): number | null => {
  if (shore(x, y) >= LEAN) return null;
  const east = shore(x - 1.5, y) - shore(x + 1.5, y),
    north = shore(x, y - 1.5) - shore(x, y + 1.5);
  return Math.hypot(east, north) < 0.5 ? null : (Math.atan2(-north, east) + TURN) % TURN;
};
export const sow = (
  T: Float32Array,
  born: number,
  x0: number,
  y0: number,
  z: number,
  edges: (x: number, y: number) => number[],
  sort: Float32Array,
  room: (x: number, y: number) => number,
): Grove => {
  const count = T.length / 6,
    rows = new Float32Array(count * ROW),
    type = new Uint8Array(count);
  for (let k = 0; k < count; k += 1) {
    const [x, y, ground, high, wide, dream] = T.subarray(k * 6, k * 6 + 6),
      [road, shore] = edges(x - x0, y - y0),
      kind = KINDS[(sort[k] ?? 0) - 1] ?? pick(x, y, high, wide, shore, road);
    const over = overWater(x - x0, y - y0, (a, b) => edges(a, b)[1]);
    type[k] = KINDS.indexOf(kind);
    rows.set(
      [
        x,
        y,
        ground,
        high,
        wide,
        over === null || type[k] === SPRUCE ? hash(x * 3.1, y * 2.3) * 6.283 : over + TURN,
        type[k] * 2 + (dream > 0.5 ? 1 : 0) + MARK[underOf(x - x0, y - y0, wide, road, over !== null, room)],
        born,
      ],
      k * ROW,
    );
  }
  return { rows, type, count, x: x0 + HALF, y: y0 + HALF, z, low: null, plot: null };
};

let beds: Beds | null = null;
const build = async (scene: THREE.Scene): Promise<void> => {
  beds = await stand(scene);
};
export const fineTrees = (scene: THREE.Scene): Promise<void> => once("tree models", () => build(scene));
export const sprout = (scene: THREE.Scene): Promise<unknown> => Promise.all([lows(scene), bushes(scene)]);
interface Close {
  d: number;
  kind: number;
  rows: Float32Array;
  k: number;
  wide: number;
  lift: number;
}
const close: Close[] = [],
  spare: Close[] = [],
  nearer = (a: Close, b: Close) => a.d - b.d;
const still = sameAsBefore(),
  view = new THREE.Frustum(),
  both = new THREE.Matrix4(),
  ball = new THREE.Sphere();
export const forest = (
  camera: THREE.PerspectiveCamera,
  groves: Iterable<Grove>,
  shadow: { x: number; y: number; r: number },
) => {
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const all = [...groves];
  underfoot(
    view,
    all.map((g) => g.low),
  );
  tend(
    all.flatMap((g) => [g.plot, g.bank ?? null]),
    shadow,
    camera,
  );
  if (!beds) return;
  const { x, y, z } = uni.uMe.value,
    place = [x, y, z, shadow.x, shadow.y, shadow.r, ...edgeParts(uni.uWave.value), ...both.elements];
  const cold = uni.uSeason.value.w,
    share = shareOf(rules.plants, drawnHigh());
  if (still([beds, cold, share, ...place, ...all])) return;
  const { near, middle, light, sparse, shade } = beds,
    every = [...near, ...middle, ...light, ...sparse, ...shade].filter(Boolean),
    eye = uni.uMe.value,
    sizes = KINDS.map((k) => shapes[k]),
    low = eye.z;
  for (const b of every) b.count = 0;
  close.length = 0;
  for (const g of all) {
    ball.center.set(g.x, g.z + 8, -g.y);
    ball.radius = 112;
    const seen = view.intersectsSphere(ball),
      dark = Math.hypot(g.x - shadow.x, g.y - shadow.y) < shadow.r + 100;
    if (!seen && !dark) continue;
    const { rows, type } = g;
    for (let k = 0; k < g.count; k += 1) {
      const s = k * ROW,
        x = rows[s],
        y = rows[s + 1],
        high = rows[s + 3];
      if (Math.floor(rows[s + 6]) % 2 === 1 && !dreamed(uni.uWave.value, x, y)) continue;
      const kind = type[k],
        slot = slotOf(KINDS[kind], x, y),
        away = Math.hypot(x - eye.x, y - eye.y, rows[s + 2] + high * 0.5 - low),
        base = sizes[kind].low,
        lift = liftOf(rows[s + 6] % 1, high, base),
        crown = crownOf(sizes[kind].wide, high, rows[s + 4]);
      if (seen) {
        ball.center.set(x, rows[s + 2] + high * 0.5, -y);
        ball.radius = high * 0.95;
        if (view.intersectsSphere(ball)) {
          if (away < NEAR[2] * share) {
            const c = (spare[close.length] ??= { d: 0, kind, rows, k, wide: crown, lift });
            c.d = away;
            c.kind = slot;
            c.rows = rows;
            c.k = k;
            c.wide = crown;
            c.lift = lift;
            close.push(c);
          }
          if (away > NEAR[0] * share && away < FAR[2] * share) middle[slot].add(rows, k, crown, lift);
          if (away > FAR[0] * share && (!THIN || away < THIN[2] * share)) light[slot].add(rows, k, crown, lift);
          if (THIN && away > THIN[0] * share) sparse[slot].add(rows, k, crown, lift);
        }
      }
      if (dark && Math.hypot(x - shadow.x, y - shadow.y) < shadow.r + 14) {
        shade[slot].add(rows, k, crown, lift);
      }
    }
  }
  for (const c of close.sort(nearer)) near[c.kind].add(c.rows, c.k, c.wide, c.lift);
  for (const list of Object.values(beds) as Bed[][])
    for (const [slot, b] of list.entries()) b?.close(leavesOf(b.count, evergreen(slot), cold));
};
