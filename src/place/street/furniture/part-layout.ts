import * as THREE from "three";
import type { Post } from "../../../base/core/body-collision.ts";
import type { Span } from "../../../base/core/solid-volume.ts";
import type { Group } from "./instanced-items.ts";
import type { Item } from "./item-meshes.ts";
import { SEAM } from "./lettering.ts";

export interface Part {
  shape: string;
  x: number;
  y: number;
  up: number;
  turn: number;
  long: number;
  size: number;
  tone: [number, number, number, number];
  reach: number;
  near: number;
  city: Group["city"];
  months: number;
  old?: boolean;
  foot?: [number, number];
  high?: number;
  tall?: number;
  lightDown?: boolean;
  lightHeight?: number;
  lightEdge?: boolean;
  ends?: [ax: number, ay: number, bx: number, by: number];
  words?: string[];
}
export interface Stand extends Post {
  foot?: Part["foot"];
  city: Group["city"];
  months: number;
  old?: boolean;
}
export const PANEL = 2.4,
  ALWAYS = 0xfff,
  FLARE = "flare",
  POOL = "pool";
export const foundation = (p: Part, ground: (x: number, y: number) => number) => {
  if (!p.ends) return { base: p.high ?? ground(...(p.foot ?? [p.x, p.y])), rise: 0 };
  const [ax, ay, bx, by] = p.ends,
    low = ground(ax, ay),
    high = ground(bx, by);
  return { base: (low + high) / 2, rise: high - low };
};
type Bounds = (shape: string) => { min: { y: number }; max: { y: number } } | null;
export const standSpans = (parts: readonly Part[], ground: (x: number, y: number) => number, bounds: Bounds) => {
  const spans = new Map<string, Span>();
  for (const p of parts) {
    if (p.ends || p.shape === POOL || p.shape.startsWith("gate")) continue;
    const box = bounds(p.shape);
    if (!box) continue;
    const { base } = foundation(p, ground),
      scale = (p.tall ?? 1) * p.size,
      bottom = base + p.up + box.min.y * scale,
      top = base + p.up + box.max.y * scale,
      at = String(p.foot ?? [p.x, p.y]),
      had = spans.get(at);
    spans.set(at, had ? { bottom: Math.min(had.bottom, bottom), top: Math.max(had.top, top) } : { bottom, top });
  }
  return spans;
};
export const displayAt = (parts: Part[], items: Item[], bounds: Bounds): void => {
  for (const p of [...parts, ...items]) Object.assign(p, { city: 0, months: ALWAYS, old: true });
  for (const model of Map.groupBy(
    parts.filter((p) => p.shape !== POOL),
    (p) => p.foot,
  ).values()) {
    const base = Math.min(...model.map((p) => p.up + (bounds(p.shape)?.min.y ?? 0) * p.size));
    for (const p of model) p.up -= Math.max(0, base);
    for (const item of items)
      if (item.x === model[0].foot?.[0] && item.y === model[0].foot[1]) item.drop = Math.max(0, base);
  }
};
const own = new THREE.Matrix4(),
  spin = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  spot = new THREE.Vector3(),
  size = new THREE.Vector3();
export const grouped = (parts: Part[], ground: (x: number, y: number) => number): Group[] =>
  Object.values(
    Object.groupBy(
      parts,
      (p) => `${p.shape} ${p.city} ${p.months} ${p.reach} ${p.old} ${p.lightDown} ${p.lightHeight} ${p.lightEdge}`,
    ),
  ).flatMap((list) => {
    if (!list?.length) return [];
    const places = new Float32Array(list.length * 16),
      tones = new Float32Array(list.length * 4),
      [{ shape, reach, near, city, months, old }] = list;
    list.forEach((p, k) => {
      const { base, rise } = foundation(p, ground);
      own
        .compose(
          spot.set(p.x, base + p.up, -p.y),
          spin.setFromAxisAngle(UP, p.turn),
          size.set(p.long * p.size, (p.tall ?? 1) * p.size, p.size),
        )
        .toArray(places, k * 16);
      if (p.ends) places[k * 16 + 1] = rise / PANEL;
      tones.set(p.tone, k * 4);
    });
    return [
      {
        shape,
        reach,
        near,
        places,
        tones,
        count: list.length,
        city,
        months,
        old,
        ...(list.some((p) => p.words?.length) && { words: list.map((p) => p.words?.join(SEAM) ?? "") }),
        ...(list[0].lightDown && { lightDown: true }),
        ...(list[0].lightHeight !== undefined && { lightHeight: list[0].lightHeight }),
        ...(list[0].lightEdge && { lightEdge: true }),
      },
    ];
  });
