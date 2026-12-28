import * as THREE from "three";
import { SEAM } from "./ink.ts";
import type { Group } from "./stage";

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
  ends?: [ax: number, ay: number, bx: number, by: number];
  words?: string[];
}
export interface Stand {
  x: number;
  y: number;
  r: number;
  low?: boolean;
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
const own = new THREE.Matrix4(),
  spin = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  spot = new THREE.Vector3(),
  size = new THREE.Vector3();
export const grouped = (parts: Part[], ground: (x: number, y: number) => number): Group[] =>
  Object.values(Object.groupBy(parts, (p) => `${p.shape} ${p.city} ${p.months} ${p.reach} ${p.old}`)).flatMap(
    (list) => {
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
        },
      ];
    },
  );
