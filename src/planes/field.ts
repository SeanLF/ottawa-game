import * as THREE from "three";
import { uni } from "../core/core";
import type { Airport } from "./pattern";

type Ground = (x: number, y: number) => number | null;
const WHITE = [0.78, 0.79, 0.78],
  YELLOW = [0.72, 0.5, 0.06],
  STEP = 12,
  HALF = 27.5;
const LIT = { edge: [1, 0.93, 0.78], start: [0.1, 1, 0.35], end: [1, 0.12, 0.06], taxi: [0.12, 0.3, 1] };
/** What is painted on the runways and taxiways, laid over the ground in pieces of 12 m, and the small lamps beside them. */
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
  /** `aim` is the way a lamp shines; without it, all around. */
  const lamp = (x: number, y: number, colour: number[], aim = [0, 0]): void => {
    spots.push(x, high(x, y) + 0.5, -y);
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
  const dots = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(spots, 3))
    .setAttribute("glow", new THREE.Float32BufferAttribute(glow, 3))
    .setAttribute("aim", new THREE.Float32BufferAttribute(aims, 2));
  const lights = new THREE.Points(
    dots,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uNight: uni.uNight, uTall: { value: 1 } },
      vertexShader:
        "attribute vec3 glow; attribute vec2 aim; uniform float uNight; uniform float uTall; varying vec3 tint; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); float far = length(v.xyz); tint = glow * uNight * 1.6 * exp(-far / 9000.0) * (dot(aim, aim) < 0.5 ? 1.0 : smoothstep(0.0, 0.15, dot(aim, normalize(cameraPosition.xz - position.xz)))); v.y += far * 0.0006; gl_Position = projectionMatrix * v; gl_PointSize = uNight < 0.03 ? 0.0 : clamp(uTall * 1.5 / far, uTall * 0.0052, uTall * 0.05); }",
      fragmentShader:
        "varying vec3 tint; void main() { float r = max(0.0, 1.0 - length(gl_PointCoord * 2.0 - 1.0)); gl_FragColor = vec4(tint * (r * 0.45 + pow(r, 4.0) * 2.0), 1.0); }",
    }),
  );
  marks.name = "runway marks";
  lights.name = "runway lamps";
  marks.receiveShadow = true;
  marks.renderOrder = 7.5;
  lights.renderOrder = 13;
  scene.add(marks, lights);
  return {
    /** The painted lines are finer than a dot from far away; the lamps are seen for miles at night. */
    show: (away: number, tall: number): void => {
      marks.visible = away < 5000;
      lights.visible = uni.uNight.value > 0.03 && away < 20000;
      lights.material.uniforms.uTall.value = tall;
    },
  };
};
