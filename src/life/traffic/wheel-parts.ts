import { Vector4 } from "three";
import type { Wheel } from "../../base/contracts/vehicles.ts";

export type Part = [code: number, x: number, y: number, z: number];
type Tyre = [side: number, up: number, ahead: number, radius: number];
interface RunningGear {
  parts?: (Part | null)[];
  wheels?: Tyre[];
}
interface Points {
  count: number;
  getX(k: number): number;
  getY(k: number): number;
  getZ(k: number): number;
}
interface PartIds {
  getX(k: number): number;
}

const WHEEL_WIDTH = 0.35;

export const partsOf = ({ parts, wheels }: RunningGear): (Part | null)[] =>
  parts ?? (wheels ?? []).map(([x, y, z]) => [z > 0 ? 2 : 1, x, y, z]);

export const wheelParts = (row: RunningGear): (Wheel | null)[] =>
  partsOf(row).map((part) => {
    if (!part || (part[0] !== 1 && part[0] !== 2 && part[0] !== 7)) return null;
    const [code, x, y, z] = part;
    const tyre = row.wheels?.find(([side, up, ahead]) => side === x && up === y && ahead === z);
    return { at: [x, y, z], radius: tyre?.[3] ?? y, steer: code !== 1 };
  });

const CENTRED = 0.12,
  WIDEST = 2.6;
interface Lump {
  low: [number, number, number];
  high: [number, number, number];
}

const lumpsOf = (points: Points, index: ArrayLike<number> | null, skip: (k: number) => boolean): Int32Array => {
  const root = Int32Array.from({ length: points.count }, (_, k) => k),
    at = new Map<string, number>(),
    top = (k: number): number => {
      let up = k;
      while (root[up] !== up) up = root[up] = root[root[up]];
      return up;
    };
  for (let k = 0; k < points.count; k += 1) {
    if (skip(k)) continue;
    const key = [points.getX(k), points.getY(k), points.getZ(k)].map((v) => Math.round(v * 1e4)).join(),
      same = at.get(key);
    if (same === undefined) at.set(key, k);
    else root[top(k)] = top(same);
  }
  for (let t = 0; index && t < index.length; t += 3)
    for (const other of [index[t + 1], index[t + 2]])
      if (!skip(index[t]) && !skip(other)) root[top(other)] = top(index[t]);
  return root.map((_, k) => top(k));
};

const boxesOf = (points: Points, lumps: Int32Array): Map<number, Lump> => {
  const boxes = new Map<number, Lump>();
  lumps.forEach((id, k) => {
    const spot = [points.getX(k), points.getY(k), points.getZ(k)],
      box = boxes.get(id) ?? { low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] };
    for (const q of [0, 1, 2]) {
      box.low[q] = Math.min(box.low[q], spot[q]);
      box.high[q] = Math.max(box.high[q], spot[q]);
    }
    boxes.set(id, box);
  });
  return boxes;
};

export const isWheelPiece = ({ low, high }: Lump, [, x, y, z]: Part, radius: number): boolean =>
  low[0] >= x - WHEEL_WIDTH &&
  high[0] <= x + WHEEL_WIDTH &&
  Math.abs((low[1] + high[1]) / 2 - y) <= radius * CENTRED &&
  Math.abs((low[2] + high[2]) / 2 - z) <= radius * CENTRED &&
  Math.max(high[1] - low[1], high[2] - low[2]) <= radius * WIDEST;

export const wheelGears = (
  points: Points,
  own: PartIds | undefined,
  parts: readonly (Part | null)[],
  wheels: readonly (Wheel | null)[],
  index: ArrayLike<number> | null,
): { gear: Float32Array; radius: Float32Array } => {
  const { count } = points,
    gear = new Float32Array(count * 4),
    radius = new Float32Array(count);
  if (!own) return { gear, radius };
  const named = (k: number): boolean => own.getX(k) >= 1,
    lumps = lumpsOf(points, index, named),
    home = new Map<number, number>();
  for (const [id, box] of boxesOf(points, lumps))
    if (!named(id))
      home.set(
        id,
        parts.findIndex((part, i) => part && wheels[i] && isWheelPiece(box, part, wheels[i].radius)),
      );
  for (let k = 0; k < count; k += 1) {
    const i = named(k) ? own.getX(k) - 1 : (home.get(lumps[k]) ?? -1),
      part = parts[i];
    if (part) gear.set(part, k * 4);
    radius[k] = wheels[i]?.radius ?? 0;
  }
  return { gear, radius };
};

const state = new Vector4();
export const stateOf = (paint: number, roll = 0, steer = 0, mark = 0): Vector4 => state.set(paint, roll, steer, mark);

export const resting = (paint = 16777215): Vector4 => stateOf(paint);
