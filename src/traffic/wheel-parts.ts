import type { Wheel } from "../contracts/vehicles.ts";

export type Part = [code: number, x: number, y: number, z: number];
type Tyre = [side: number, up: number, ahead: number, radius: number];
interface RunningGear {
  parts?: (Part | null)[];
  wheels?: Tyre[];
}

export const partsOf = ({ parts, wheels }: RunningGear): (Part | null)[] =>
  parts ?? (wheels ?? []).map(([x, y, z]) => [z > 0 ? 2 : 1, x, y, z]);

export const wheelParts = (row: RunningGear): (Wheel | null)[] =>
  partsOf(row).map((part) => {
    if (!part || (part[0] !== 1 && part[0] !== 2 && part[0] !== 7)) return null;
    const [code, x, y, z] = part;
    const tyre = row.wheels?.find(([side, up, ahead]) => side === x && up === y && ahead === z);
    return { at: [x, y, z], radius: tyre?.[3] ?? y, steer: code !== 1 };
  });
