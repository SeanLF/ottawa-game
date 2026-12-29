import raw from "../contracts/stations.json" with { type: "json" };
import type { Part, Thing } from "./things.ts";

export const stationKinds = ["pavilion", "trackside", "facade"] as const;
export type StationKind = (typeof stationKinds)[number];
export interface StationInput {
  kind: string;
  width: number;
  depth: number;
  bays: number;
  sign: string;
  seed: number;
}
export interface StationRow extends StationInput {
  id: string;
  name: string;
  line: string;
}
interface Table {
  source: string;
  why: string;
  kinds: Record<StationKind, Omit<StationInput, "kind"> & { label: string }>;
  list: StationRow[];
}
export const table = raw as Table;
const tuple = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
const num = (value: number): number => Math.round(value * 100) / 100;
const slug = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const part = (use: string, at: [number, number, number], extra: Partial<Part> = {}): Part => ({ use, at, ...extra });
const kindOf = (kind: string): StationKind => {
  if (!(stationKinds as readonly string[]).includes(kind)) throw new Error(`unknown station kind ${kind}`);
  return kind as StationKind;
};
const addBays = (
  parts: Record<string, Part>,
  bay: { kind: StationKind; width: number; depth: number; count: number; size: number; front: number },
): void => {
  const { kind, width, depth, count, size, front } = bay;
  for (let k = 0; k < count; k += 1) {
    const x = -width / 2 + (k + 0.5) * size,
      wide = size / 4;
    parts[`glass-${k}`] = part("station:glass", tuple(x, 0, front), { scale: tuple(wide, 1, 1) });
    const roofZ = kind === "pavilion" ? 0 : kind === "trackside" ? clamp(front - 1.2, -depth / 2 + 1.3, front) : 0,
      roofDeep = kind === "facade" ? 0.5 : 1;
    parts[`ceiling-${k}`] = part("station:ceiling", tuple(x, 3.56, roofZ), { scale: tuple(wide, 1, roofDeep) });
  }
  if (kind !== "pavilion") return;
  for (let k = 0; k < count; k += 1) {
    const x = -width / 2 + (k + 0.5) * size;
    parts[`back-${k}`] = part("station:glass", tuple(x, 0, -depth / 2), {
      scale: tuple(size / 4, 1, 1),
      turn: Math.PI,
    });
  }
  if (depth <= 5) return;
  for (const side of [-1, 1])
    parts[`side-${side}`] = part("station:glass", tuple(side * (width / 2), 0, 0), {
      scale: tuple(clamp(depth / 4, 0.4, 2), 1, 1),
      turn: (side * Math.PI) / 2,
    });
};
const addFittings = (
  parts: Record<string, Part>,
  kind: StationKind,
  size: { width: number; depth: number; front: number; inner: number },
  sign: string,
  flip: number,
): void => {
  const { width, depth, front, inner } = size,
    markerWide = clamp(width * 0.12, 0.5, 1),
    reach = Math.min(width * 0.25, 5),
    stairX = flip * reach * 0.6,
    liftX = -flip * reach * 0.6,
    fitZ = kind === "facade" ? 0 : clamp(inner, -depth / 2 + 1.4, front - 1.4),
    edge = Math.max(0, width / 2 - 1.2),
    outside = front + (kind === "facade" ? 0.8 : 1.1);
  parts.band = part("station:band", tuple(0, 4.05, front + 0.14), {
    scale: tuple(width / 4, 1, 1),
    text: sign,
  });
  parts.marker = part("station:marker", tuple(-width / 2 + markerWide, 4.75, front + 0.22), {
    scale: tuple(markerWide, markerWide, markerWide),
  });
  parts.gate = part("station:gate", tuple(0, 0, inner), { scale: tuple(clamp(width / 5, 0.4, 1), 1, 1) });
  parts.stairs = part("station:stairs", tuple(stairX, 0, fitZ));
  parts.lift = part("station:lift", tuple(liftX, 0, fitZ));
  parts.bench = part("station:bench", tuple(-edge, 0, outside));
  parts.map = part("station:map", tuple(clamp(edge * 0.3, -edge, edge), 0, outside));
  parts.racks = part("station:racks", tuple(edge, 0, outside + (kind === "facade" ? 1.2 : 0.9)));
};
export const station = ({ kind: rawKind, width, depth, bays, sign, seed }: StationInput): Thing => {
  const kind = kindOf(rawKind),
    count = Math.max(1, Math.round(bays)),
    bay = width / count,
    flip = seed % 2 ? 1 : -1,
    front = kind === "facade" ? 0 : depth / 2,
    inner = kind === "facade" ? -0.7 : kind === "pavilion" ? 0 : Math.max(0, front - 1.8),
    parts: Record<string, Part> = {};
  addBays(parts, { kind, width, depth, count, size: bay, front });
  addFittings(parts, kind, { width, depth, front, inner }, sign, flip);
  return {
    id: `station:${kind}:${slug(sign)}-${num(width)}-${count}-${seed}`,
    far: "none",
    extends: "station:kit",
    tags: ["station", kind],
    parts,
    variants: {
      escalator: { stairs: { use: "station:escalator" } },
      reversed: {
        stairs: { at: tuple(-flip * Math.min(width * 0.25, 5) * 0.6, 0, parts.stairs?.at[2] ?? 0) },
        lift: { at: tuple(flip * Math.min(width * 0.25, 5) * 0.6, 0, parts.lift?.at[2] ?? 0) },
      },
    },
  };
};
export const variantOf = (seed: number): string | undefined =>
  seed % 3 === 0 ? "escalator" : seed % 5 === 0 ? "reversed" : undefined;
