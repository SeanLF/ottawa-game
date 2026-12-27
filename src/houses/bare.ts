import type { Face } from "./shape.ts";
import { box, dim, dyed, type Frame, rect, type Sink, type Tone } from "./sink.ts";

/** A stretch of wall without windows: along the wall, from the ground to its top, and what it is made of. */
export interface Bare {
  u0: number;
  u1: number;
  low: number;
  high: number;
  made: Face["wall"]["made"];
  seed: number /** A wall from before there were meters and vents. */;
  aged?: boolean;
}
export interface Fitting {
  kind: "joint" | "pipe" | "vent" | "meter" | "door";
  u: number;
  v: number;
  wide: number;
  tall: number;
}
const LEAST = 3,
  PIPES = 16,
  DOORS = 7,
  VENTS = 7,
  CAST = 3.4,
  EDGE = 0.4,
  DOOR = [1, 2.15] as const,
  CLEAR = 0.5,
  POURED = new Set<Bare["made"]>(["concrete", "plaster", "metal"]),
  PAINT = ["#4a5450", "#5b5f63", "#6a4a3a", "#3f4a58"];
const dice = (seed: number, k: number): number => {
  const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** What stands on a blank wall: joints where it is cast, a rain pipe, vents, a meter, and a service door where there is room. Nothing covers anything else. */
export const fittings = ({ u0, u1, low, high, made, seed, aged }: Bare): Fitting[] => {
  const long = u1 - u0,
    tall = high - low,
    out: Fitting[] = [];
  if (long < LEAST || tall < 2.4) return out;
  const free = (f: Fitting): boolean =>
    f.u - f.wide / 2 > u0 + 0.1 &&
    f.u + f.wide / 2 < u1 - 0.1 &&
    f.v + f.tall < high - 0.1 &&
    out.every(
      (o) =>
        o.kind === "joint" ||
        Math.abs(o.u - f.u) > (o.wide + f.wide) / 2 + CLEAR ||
        o.v > f.v + f.tall + 0.2 ||
        o.v + o.tall < f.v - 0.2,
    );
  const add = (
    kind: Fitting["kind"],
    wide: number,
    high1: number,
    at: (n: number) => readonly [u: number, v: number],
  ): void => {
    for (let n = 0; n < 6; n += 1) {
      const [u, v] = at(n),
        f = { kind, u, v, wide, tall: high1 };
      if (free(f)) {
        out.push(f);
        return;
      }
    }
  };
  if (POURED.has(made)) {
    const n = Math.round(long / CAST);
    for (let k = 1; k < n; k += 1) out.push({ kind: "joint", u: u0 + (long * k) / n, v: low, wide: 0.025, tall });
  }
  for (let k = 0; k < Math.ceil(long / PIPES); k += 1)
    add("pipe", 0.1, tall - 0.55, () => [
      dice(seed, 1) < 0.5 ? u0 + EDGE + k * PIPES : u1 - EDGE - k * PIPES,
      low + 0.25,
    ]);
  if (long > DOORS) add("door", ...DOOR, (n) => [u0 + long * (0.2 + 0.6 * dice(seed, 10 + n)), low + 0.12]);
  if (aged) return out;
  add("meter", 0.42, 0.55, (n) => [u0 + long * dice(seed, 20 + n), low + 1.15]);
  for (let k = 0; k < Math.max(1, Math.floor(long / VENTS)); k += 1)
    add("vent", 0.62, 0.42, (n) => [
      u0 + long * dice(seed, 30 + k * 7 + n),
      low + (dice(seed, 60 + k) < 0.35 ? 0.45 : 2.45),
    ]);
  return out;
};
export const bare = (s: Sink, f: Frame, at: Bare, wall: Tone): void => {
  const dark = dim(wall, 0.42),
    steel = dyed("#8d9091", "metal"),
    paint = dyed(PAINT[Math.floor(dice(at.seed, 3) * PAINT.length)], "boards");
  for (const { kind, u, v, wide, tall } of fittings(at)) {
    const a = u - wide / 2,
      b = u + wide / 2;
    if (kind === "joint") rect(s, f, a, b, v, v + tall, 0.004, dim(wall, 0.62));
    if (kind === "pipe") {
      const pipe = dim(wall, 0.72);
      box(s, f, a, b, v, v + tall, 0.05, 0.14, pipe);
      box(s, f, u - 0.13, u + 0.13, v + tall, v + tall + 0.24, 0.01, 0.22, pipe);
      for (let h = v + 0.6; h < v + tall; h += 2.2) box(s, f, a - 0.03, b + 0.03, h, h + 0.05, 0, 0.16, dim(pipe, 0.8));
    }
    if (kind === "vent") {
      box(s, f, a, b, v, v + tall, 0, 0.05, steel);
      for (let k = 0; k < 5; k += 1)
        rect(s, f, a + 0.05, b - 0.05, v + 0.05 + k * 0.07, v + 0.085 + k * 0.07, 0.054, dark);
    }
    if (kind === "meter") {
      box(s, f, a, b, v, v + tall, 0, 0.16, steel);
      box(s, f, u - 0.02, u + 0.02, at.low, v, 0.02, 0.06, dim(steel, 0.8));
      rect(s, f, a + 0.05, b - 0.05, v + tall * 0.45, v + tall - 0.06, 0.164, dark);
    }
    if (kind === "door") {
      box(s, f, a - 0.09, b + 0.09, v, v + tall + 0.09, 0, 0.04, dim(paint, 0.7));
      rect(s, f, a, b, v, v + tall, 0.044, paint);
      box(s, f, b - 0.16, b - 0.06, v + 0.98, v + 1.04, 0.044, 0.11, steel);
      box(s, f, a - 0.2, b + 0.2, at.low - 0.3, v, 0, 0.7, dyed("#a29d94", "concrete"));
      box(s, f, a - 0.15, b + 0.15, v + tall + 0.2, v + tall + 0.27, 0, 0.55, dim(paint, 0.8));
    }
  }
};
