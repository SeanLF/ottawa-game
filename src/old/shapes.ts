import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import look from "./look.json";

type Tone = readonly [r: number, g: number, b: number];
const IRON: Tone = [0.028, 0.036, 0.032],
  BRASS: Tone = [0.1, 0.085, 0.05],
  PANE: Tone = [0.42, 0.4, 0.34],
  FLAME: Tone = [1, 0.62, 0.24],
  WOOD: Tone = [0.185, 0.145, 0.105],
  ARM: Tone = [0.24, 0.195, 0.145],
  CHINA: Tone = [0.62, 0.62, 0.57];
/** Gives a shape one colour and says how much of it shines by night. */
const dyed = (g: THREE.BufferGeometry, tone: Tone, shine = 0): THREE.BufferGeometry => {
  const n = g.attributes.position.count;
  g.deleteAttribute("uv");
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(
      Float32Array.from({ length: n * 3 }, (_, k) => tone[k % 3]),
      3,
    ),
  );
  g.setAttribute("shine", new THREE.BufferAttribute(new Float32Array(n).fill(shine), 1));
  return g;
};
const rod = (low: number, high: number, from: number, to: number, sides: number, tone: Tone, shine = 0, open = true) =>
  dyed(new THREE.CylinderGeometry(high, low, to - from, sides, 1, open).translate(0, (from + to) / 2, 0), tone, shine);
const box = (x: number, y: number, z: number, w: number, h: number, d: number, tone: Tone) =>
  dyed(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tone);
/** A gas lamp: a cast iron post, a bar for the ladder of the lamplighter, a lantern of four panes and the flame in it. */
export const gasLamp = (): THREE.BufferGeometry => {
  const h = look.lamps.tall,
    foot = h - 0.62,
    turned = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 4);
  return mergeGeometries([
    rod(0.15, 0.12, 0, 0.32, 8, IRON),
    rod(0.115, 0.075, 0.32, 0.9, 8, IRON),
    rod(0.055, 0.04, 0.9, foot, 8, IRON),
    rod(0.075, 0.075, 0.88, 0.94, 8, IRON),
    rod(0.07, 0.07, foot - 0.12, foot - 0.07, 8, IRON),
    box(0, foot - 0.3, 0, 0.56, 0.035, 0.035, IRON),
    turned(rod(0.1, 0.1, foot, foot + 0.04, 4, IRON, 0, false)),
    turned(rod(0.105, 0.2, foot + 0.04, h - 0.16, 4, PANE, 0.85)),
    turned(rod(0.235, 0.05, h - 0.16, h, 4, IRON, 0, false)),
    rod(0.035, 0.05, h, h + 0.09, 6, IRON, 0, false),
    rod(0.012, 0.012, foot + 0.04, foot + 0.17, 4, BRASS),
    rod(0.045, 0.006, foot + 0.17, foot + 0.34, 6, FLAME, 1, false),
    ...[0, 1, 2, 3].map((k) => {
      const g = box(0, 0, 0, 0.018, 0.44, 0.018, IRON);
      g.rotateX(0.155)
        .translate(0, foot + 0.25, 0.155)
        .rotateY((k * Math.PI) / 2 + Math.PI / 4);
      return g;
    }),
  ]);
};
/** A pole for the wires: the tall one carries two arms, the plain one across the street only the wire over the tracks. The arms lie along x. */
export const pole = (arms: boolean): THREE.BufferGeometry => {
  const tall = arms ? look.poles.tall : 6.6,
    parts = [rod(0.17, 0.105, -0.4, tall, 7, WOOD), rod(0.105, 0.02, tall, tall + 0.09, 7, WOOD)];
  for (const down of arms ? [0.55, 1.35] : []) {
    parts.push(box(0, tall - down, 0.13, 2.3, 0.11, 0.09, ARM));
    for (const x of [-1.02, -0.52, 0.52, 1.02])
      parts.push(rod(0.035, 0.02, tall - down + 0.05, tall - down + 0.17, 5, CHINA).translate(x, 0, 0.13));
  }
  return mergeGeometries(parts);
};
/** Where the wires sit on the arms of the tall pole: metres to the side and up. */
export const pins = (tall: number): [out: number, up: number][] =>
  [0.55, 1.35].flatMap((down): [number, number][] => [-1.02, -0.52, 0.52, 1.02].map((x) => [x, tall - down + 0.17]));
