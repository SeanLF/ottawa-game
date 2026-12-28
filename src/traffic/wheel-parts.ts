import { Vector4 } from "three";
import type { Wheel } from "../contracts/vehicles.ts";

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

export const WHEEL_WIDTH = 0.35;

export const partsOf = ({ parts, wheels }: RunningGear): (Part | null)[] =>
  parts ?? (wheels ?? []).map(([x, y, z]) => [z > 0 ? 2 : 1, x, y, z]);

export const wheelParts = (row: RunningGear): (Wheel | null)[] =>
  partsOf(row).map((part) => {
    if (!part || (part[0] !== 1 && part[0] !== 2 && part[0] !== 7)) return null;
    const [code, x, y, z] = part;
    const tyre = row.wheels?.find(([side, up, ahead]) => side === x && up === y && ahead === z);
    return { at: [x, y, z], radius: tyre?.[3] ?? y, steer: code !== 1 };
  });

const wheelAt = (
  points: Points,
  k: number,
  parts: readonly (Part | null)[],
  wheels: readonly (Wheel | null)[],
): [Part, Wheel] | null => {
  const x = points.getX(k),
    y = points.getY(k),
    z = points.getZ(k);
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i],
      wheel = wheels[i];
    if (!part || !wheel) continue;
    const [, wx, wy, wz] = part;
    if (Math.abs(x - wx) <= WHEEL_WIDTH && Math.hypot(y - wy, z - wz) <= wheel.radius) return [part, wheel];
  }
  return null;
};

export const wheelGears = (
  points: Points,
  own: PartIds | undefined,
  parts: readonly (Part | null)[],
  wheels: readonly (Wheel | null)[],
): { gear: Float32Array; radius: Float32Array } => {
  const count = points.count,
    gear = new Float32Array(count * 4),
    radius = new Float32Array(count);
  if (!own) return { gear, radius };
  for (let k = 0; k < count; k += 1) {
    const id = own.getX(k) - 1,
      part = parts[id];
    if (part) gear.set(part, k * 4);
    radius[k] = wheels[id]?.radius ?? 0;
  }
  for (let k = 0; k < count; k += 1) {
    if (own.getX(k) - 1 >= 0) continue;
    const hit = wheelAt(points, k, parts, wheels);
    if (!hit) continue;
    const [part, wheel] = hit;
    gear.set(part, k * 4);
    radius[k] = wheel.radius;
  }
  return { gear, radius };
};

const state = new Vector4();
export const stateOf = (paint: number, roll = 0, steer = 0, mark = 0): Vector4 => state.set(paint, roll, steer, mark);

export const resting = (paint = 16777215): Vector4 => stateOf(paint);
