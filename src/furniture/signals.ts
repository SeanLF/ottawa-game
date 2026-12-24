import * as THREE from "three";
import type { Signals } from "./stock";
import { shift } from "./phases";
import { FLARE, type Group } from "./stage";

const POLES = [["signal_pole", 0.2], ["signal_post", 0.17], ["signal_short", 0.13]] as const, BEAMS = [3, 5, 8], REACH = 320, NEAR = 55;
export interface Part { shape: string; x: number; y: number; up: number; turn: number; long: number; tone: [number, number, number, number]; reach: number; near: number; r: number; city: Group["city"]; foot?: [number, number] }
export const signalParts = ({ poles, beams, heads }: Signals): Part[] => {
  const part = (more: Partial<Part> & Pick<Part, "shape" | "x" | "y">): Part => ({ up: 0, turn: 0, long: 1, tone: [1, 1, 1, 0], reach: REACH, near: NEAR, r: 0, city: 1, ...more }), foot = (k: number) => ({ x: poles[k][0], y: poles[k][1] });
  return [
    ...poles.map(([x, y, size]) => part({ shape: POLES[size][0], x, y, r: POLES[size][1] })),
    ...beams.map(([k, turn, long]) => { const own = BEAMS.reduce((a, b) => (Math.abs(b - long) < Math.abs(a - long) ? b : a)); return part({ shape: `signal_beam_${own}`, ...foot(k), turn, long: long / own }); }),
    ...heads.flatMap(([k, out, turn, up, face, crossing, way, walk]) => {
      const { x, y } = foot(k), at = { foot: [x, y] as [number, number], x: x + Math.cos(turn) * out + Math.cos(face) * 0.24, y: y + Math.sin(turn) * out + Math.sin(face) * 0.24, up, turn: face + Math.PI / 2, tone: [shift(crossing), way, walk, 1] as Part["tone"] };
      return [part({ shape: walk ? "signal_walk" : "signal_head", ...at, reach: walk ? 140 : REACH, near: walk ? 40 : NEAR }), part({ shape: FLARE, ...at, reach: walk ? 90 : REACH * 1.6, near: 0 })];
    }),
  ];
};
const own = new THREE.Matrix4(), spin = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), size = new THREE.Vector3();
export const grouped = (parts: Part[], ground: (x: number, y: number) => number): Group[] => Object.values(Object.groupBy(parts, (p) => `${p.shape} ${p.city}`)).flatMap((list) => {
  if (!list?.length) return [];
  const places = new Float32Array(list.length * 16), tones = new Float32Array(list.length * 4);
  list.forEach((p, k) => { own.compose(spot.set(p.x, ground(...(p.foot ?? [p.x, p.y])) + p.up, -p.y), spin.setFromAxisAngle(UP, p.turn), size.set(p.long, 1, 1)).toArray(places, k * 16); tones.set(p.tone, k * 4); });
  return [{ shape: list[0].shape, reach: list[0].reach, near: list[0].near, places, tones, count: list.length, city: list[0].city }];
});
