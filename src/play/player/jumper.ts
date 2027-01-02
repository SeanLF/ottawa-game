import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Act } from "./figure.ts";
import { type Air, type Drawn, joined, type Leap, next, pictures, share, sinks, type Take } from "./leaps.ts";

export interface Jumps {
  wide: number;
  acts: Record<Take, [first: number, count: number]>;
  bones: string[];
  above: number[];
  rest: number[];
}
export interface Steps {
  a: Act;
  x: number;
  b: Act;
  y: number;
  k: number;
}
interface Pose {
  turns: Quaternion[];
  hips: Vector3;
}
export type Jumped = Drawn<Quaternion, Vector3>;
export type Moved = Omit<Jumped, "cells">;
const FEET = ["foot_l", "foot_r"] as const;
const floats = (half: Uint16Array): Float32Array => Float32Array.from(half, (v) => DataUtils.fromHalfFloat(v));
export const jumper = ({ wide, acts, bones, above, rest: places }: Jumps, jumps: Uint16Array, walks: Uint16Array) => {
  const n = bones.length,
    own = floats(jumps),
    steps = floats(walks),
    rest = bones.map((_, k) => new Vector3().fromArray(places, k * 3)),
    gaps = rest.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(rest[above[k]]))),
    twin = bones.map((b) => bones.indexOf(b.replace(/_([lr])$/, (_, s: string) => (s === "l" ? "_r" : "_l")))),
    pelvis = bones.indexOf("pelvis"),
    feet = FEET.map((f) => bones.indexOf(f));
  const blank = (): Pose => ({ turns: bones.map(() => new Quaternion()), hips: new Vector3() }),
    sum = blank(),
    other = blank(),
    before = blank(),
    now = blank(),
    at = bones.map(() => new Vector3()),
    m = new Matrix4(),
    q = new Quaternion(),
    p = new Vector3();
  const out: Jumped = { cells: new Float32Array(n * 12), turns: now.turns, hips: now.hips, share: 0, sinks: 0 };
  const placed = (row: number, bone: number): Matrix4 => {
    const c = (row * n + bone) * 12,
      e = steps;
    return m.set(
      e[c],
      e[c + 1],
      e[c + 2],
      e[c + 3],
      e[c + 4],
      e[c + 5],
      e[c + 6],
      e[c + 7],
      e[c + 8],
      e[c + 9],
      e[c + 10],
      e[c + 11],
      0,
      0,
      0,
      1,
    );
  };
  const clear = (into: Pose): void => {
    for (const t of into.turns) t.set(0, 0, 0, 0);
    into.hips.set(0, 0, 0);
  };
  const add = (into: Quaternion, from: Quaternion, much: number): void => {
    const s = into.dot(from) < 0 ? -much : much;
    into.set(into.x + from.x * s, into.y + from.y * s, into.z + from.z * s, into.w + from.w * s);
  };
  const between = (
    first: number,
    count: number,
    x: number,
    round: boolean,
    each: (row: number, much: number) => void,
  ): void => {
    const t = round ? x % count : Math.min(count - 1, Math.max(0, x)),
      low = Math.floor(t),
      f = t - low;
    if (f < 1) each(first + low, 1 - f);
    if (f > 0) each(first + (round ? (low + 1) % count : Math.min(count - 1, low + 1)), f);
  };
  const walking = (into: Pose, { a, x, b, y, k }: Steps, much: number): void => {
    for (const [[first, count], t, part] of [
      [a, x, 1 - k],
      [b, y, k],
    ] as const)
      if (part > 0)
        between(first, count, t, true, (row, f) => {
          for (let b = 0; b < n; b += 1)
            add(into.turns[b], q.setFromRotationMatrix(placed(row, b)).normalize(), f * part * much);
          into.hips.addScaledVector(p.copy(rest[pelvis]).applyMatrix4(placed(row, pelvis)), f * part * much);
        });
  };
  const jumping = (into: Pose, l: Leap): void => {
    for (const [take, x, much] of pictures(l)) {
      const [first, count] = acts[take];
      between(first, count, x, take === "fall", (row, f) => {
        const o = row * wide;
        for (let b = 0; b < n; b += 1) add(into.turns[b], q.fromArray(own, o + b * 4), f * much);
        into.hips.addScaledVector(p.fromArray(own, o + n * 4), f * much);
      });
    }
  };
  const mirrored = (from: Pose, into: Pose): Pose => {
    from.turns.forEach((t, k) => into.turns[twin[k]].set(t.x, -t.y, -t.z, t.w));
    into.hips.set(-from.hips.x, from.hips.y, from.hips.z);
    return into;
  };
  const apart = (row: number): number => {
    const [l, r] = feet.map((f) => p.copy(rest[f]).applyMatrix4(placed(row, f)).z);
    return l - r;
  };
  const leads = ([first, count]: Act, side: 1 | -1): number => {
    let best = 0;
    for (let k = 1; k < count; k += 1) if (apart(first + k) * side > apart(first + best) * side) best = k;
    return best;
  };
  const swings = ({ a, x }: Steps): boolean => {
    if (!a[3]) return true;
    const [first, count] = a,
      k = Math.floor(x),
      ahead = (d: number): number => apart(first + ((k + d) % count));
    return ahead(2) >= ahead(0);
  };
  const sole = Math.min(...feet.map((f) => rest[f].y));
  const chained = (over: number, stands: number): void => {
    at[pelvis].copy(now.hips);
    for (let k = 0; k < n; k += 1)
      if (above[k] >= 0) at[k].copy(gaps[k]).applyQuaternion(now.turns[above[k]]).add(at[above[k]]);
    const short = sole - over - Math.min(...feet.map((f) => at[f].y)),
      much = short > 0 ? short : short * stands;
    now.hips.y += much;
    for (const p of at) p.y += much;
  };
  const written = (): void => {
    for (let k = 0; k < n; k += 1) {
      const e = m.makeRotationFromQuaternion(now.turns[k]).elements,
        t = p.copy(rest[k]).applyQuaternion(now.turns[k]),
        o = k * 12;
      out.cells.set(
        [e[0], e[4], e[8], at[k].x - t.x, e[1], e[5], e[9], at[k].y - t.y, e[2], e[6], e[10], at[k].z - t.z],
        o,
      );
    }
  };
  let leap: Leap | null = null,
    left = true;
  const strides = (walk: Steps): Moved => {
    clear(sum);
    walking(sum, walk, 1);
    now.turns.forEach((t, b) => t.copy(sum.turns[b]).normalize());
    now.hips.copy(sum.hips);
    out.share = out.sinks = 0;
    return out;
  };
  return {
    lands: (act: Act): number => leads(act, left ? 1 : -1),
    step: (dt: number, air: Air | null, speed: number, walk: Steps): Jumped | null => {
      const was: Leap | null = leap;
      leap = next(was, air, speed, dt);
      if (!leap) return null;
      if (!was) {
        clear(before);
        walking(before, walk, 1);
        for (const t of before.turns) t.normalize();
        left = swings(walk);
      } else if (was.down !== leap.down) {
        now.turns.forEach((t, k) => before.turns[k].copy(t));
        before.hips.copy(now.hips);
        if (!leap.down) left = swings(walk);
      }
      clear(sum);
      jumping(sum, leap);
      const into = left ? sum : mirrored(sum, other),
        rests = leap.down ? 1 - pictures(leap).reduce((all, [, , much]) => all + much, 0) : 0;
      if (rests > 0) walking(into, walk, rests);
      const k = joined(leap);
      now.turns.forEach((t, b) => t.copy(before.turns[b]).slerp(into.turns[b].normalize(), k));
      now.hips.lerpVectors(before.hips, into.hips, k);
      out.share = share(leap);
      out.sinks = sinks(leap);
      chained(leap.over - out.sinks, leap.down ? k * out.share : 0);
      written();
      return out;
    },
    walks: strides,
    stands: (walk: Steps): Jumped => {
      strides(walk);
      chained(0, 0);
      written();
      return out;
    },
    still: (): void => {
      leap = null;
    },
  };
};
export type Jumper = ReturnType<typeof jumper>;
