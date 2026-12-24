import * as THREE from "three";
import type { Group } from "./stage";

export interface Part { shape: string; x: number; y: number; up: number; turn: number; long: number; size: number; tone: [number, number, number, number]; reach: number; near: number; city: Group["city"]; months: number; foot?: [number, number]; high?: number; words?: string[] }
export interface Stand { x: number; y: number; r: number; city: Group["city"]; months: number }
export const ALWAYS = 0xfff, FLARE = "flare", POOL = "pool";
const own = new THREE.Matrix4(), spin = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), size = new THREE.Vector3();
export const grouped = (parts: Part[], ground: (x: number, y: number) => number): Group[] => Object.values(Object.groupBy(parts, (p) => `${p.shape} ${p.city} ${p.months} ${p.reach}`)).flatMap((list) => {
  if (!list?.length) return [];
  const places = new Float32Array(list.length * 16), tones = new Float32Array(list.length * 4), [{ shape, reach, near, city, months }] = list;
  list.forEach((p, k) => { own.compose(spot.set(p.x, (p.high ?? ground(...(p.foot ?? [p.x, p.y]))) + p.up, -p.y), spin.setFromAxisAngle(UP, p.turn), size.set(p.long * p.size, p.size, p.size)).toArray(places, k * 16); tones.set(p.tone, k * 4); });
  return [{ shape, reach, near, places, tones, count: list.length, city, months, ...(list.some((p) => p.words?.length) && { words: list.map((p) => p.words?.[0] ?? "") }) }];
});
