import * as THREE from "three/webgpu";
import { uni } from "../../base/core/runtime-globals.ts";
import type { Airport } from "./airport-schedule.ts";
import { lamplight } from "./apron-floodlights.ts";

type Ground = (x: number, y: number) => number | null;
const WHITE = [0.78, 0.79, 0.78],
  YELLOW = [0.72, 0.5, 0.06],
  STEP = 12,
  HALF = 27.5;
const LIT = { edge: [1, 0.93, 0.78], start: [0.1, 1, 0.35], end: [1, 0.12, 0.06], taxi: [0.12, 0.3, 1] };
export const field = (scene: THREE.Scene, port: Airport, ground: Ground) => {
  const at: number[] = [],
    tone: number[] = [],
    index: number[] = [],
    spots: number[] = [],
    glow: number[] = [],
    aims: number[] = [];
  const high = (x: number, y: number): number => ground(x, y) ?? 0;
  const strip = (ax: number, ay: number, bx: number, by: number, wide: number, colour: number[]): void => {
    const long = Math.hypot(bx - ax, by - ay),
      n = Math.max(1, Math.ceil(long / STEP)),
      nx = ((-(by - ay) / long) * wide) / 2,
      ny = (((bx - ax) / long) * wide) / 2,
      from = at.length / 3;
    for (let k = 0; k <= n; k += 1)
      for (const s of [1, -1]) {
        const x = ax + ((bx - ax) * k) / n + nx * s,
          y = ay + ((by - ay) * k) / n + ny * s;
        at.push(x, high(x, y) + 0.05, -y);
        tone.push(...colour);
      }
    for (let k = 0; k < n; k += 1) {
      const o = from + k * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  };
  const lamp = (x: number, y: number, colour: number[], aim = [0, 0]): void => {
    spots.push(x, high(x, y), -y);
    glow.push(...colour);
    aims.push(aim[0], -aim[1]);
  };
  port.runways.forEach(([ax, ay, dx, dy], k) => {
    const long = Math.hypot(dx, dy),
      ux = dx / long,
      uy = dy / long,
      on = (s: number, off: number): [number, number] => [ax + ux * s - uy * off, ay + uy * s + ux * off];
    for (let b = 0; b < 12; b += 1) {
      const off = (b < 6 ? b - 7 : b - 4) * 3.4;
      strip(...on(8, off), ...on(38, off), 1.8, WHITE);
    }
    for (const side of [-1, 1]) strip(...on(300, side * 11), ...on(350, side * 11), 7, WHITE);
    for (let off = -24; off <= 24; off += 6) {
      lamp(...on(0, off), LIT.start, [-ux, -uy]);
      lamp(...on(long, off), LIT.end, [-ux, -uy]);
    }
    if (k % 2) return;
    for (let s = 70; s < long - 70; s += 50) strip(...on(s, 0), ...on(Math.min(long - 70, s + 30), 0), 0.9, WHITE);
    for (const side of [-1, 1]) {
      strip(...on(0, side * HALF), ...on(long, side * HALF), 0.9, WHITE);
      for (let s = 60; s < long; s += 60) lamp(...on(s, side * (HALF + 2)), LIT.edge);
    }
  });
  const seen = new Set<string>();
  for (const way of port.ways.flat(2))
    for (let k = 2; k < way.length; k += 2) {
      const [ax, ay, bx, by] = way.slice(k - 2, k + 2),
        key = [`${ax},${ay}`, `${bx},${by}`].sort().join(" "),
        long = Math.hypot(bx - ax, by - ay);
      if (seen.has(key) || long < 0.5) continue;
      seen.add(key);
      strip(ax, ay, bx, by, 0.3, YELLOW);
      for (let s = 25; s < long; s += 50)
        for (const side of [-1, 1])
          lamp(
            ax + ((bx - ax) * s) / long - ((by - ay) / long) * 12 * side,
            ay + ((by - ay) * s) / long + ((bx - ax) / long) * 12 * side,
            LIT.taxi,
          );
    }
  const lines = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(tone, 3))
    .setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(
        at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    )
    .setIndex(index);
  const marks = new THREE.Mesh(
    lines,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  const lights = lamplight(scene, { spots, glow, aims });
  marks.name = "runway marks";
  marks.receiveShadow = true;
  marks.renderOrder = 7.5;
  scene.add(marks);
  return {
    show: (away: number): void => {
      marks.visible = away < 5000;
      lights.show(away, uni.uNight.value);
    },
  };
};
