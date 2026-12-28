import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  float,
  Fn,
  positionGeometry,
  screenSize,
  smoothstep,
  varying,
  vec4,
} from "three/tsl";
import { uni } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import type { Airport } from "./pattern";

type Ground = (x: number, y: number) => number | null;
const WHITE = [0.78, 0.79, 0.78],
  YELLOW = [0.72, 0.5, 0.06],
  STEP = 12,
  HALF = 27.5;
const LIT = { edge: [1, 0.93, 0.78], start: [0.1, 1, 0.35], end: [1, 0.12, 0.06], taxi: [0.12, 0.3, 1] };
const lamplight = (spots: number[], glow: number[], aims: number[]): THREE.Mesh => {
  const shape = new THREE.InstancedBufferGeometry(),
    sheet = new THREE.PlaneGeometry(2, 2),
    spot = attribute<"vec3">("spot", "vec3"),
    aim = attribute<"vec2">("aim", "vec2"),
    seen = cameraViewMatrix.mul(vec4(spot, 1)),
    far = seen.xyz.length(),
    faces = aim
      .dot(aim)
      .lessThan(0.5)
      .select(float(1), smoothstep(0, 0.15, aim.dot(cameraPosition.xz.sub(spot.xz).normalize()))),
    tint = varying(attribute<"vec3">("glow", "vec3").mul(now.night).mul(1.6).mul(far.div(-9000).exp()).mul(faces)),
    core = varying(positionGeometry.xy).length().oneMinus().max(0),
    made = new THREE.MeshBasicNodeMaterial({
      name: "runway lamps",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  made.vertexNode = Fn(() => {
    const view = seen.toVar();
    view.y.addAssign(far.mul(0.0006));
    const at = cameraProjectionMatrix.mul(view).toVar(),
      wide = screenSize.y.mul(1.5).div(far).clamp(screenSize.y.mul(0.0052), screenSize.y.mul(0.05));
    at.xy.addAssign(positionGeometry.xy.mul(wide).div(screenSize).mul(at.w));
    return at;
  })() as unknown as Node<"vec4">;
  made.colorNode = tint.mul(core.mul(0.45).add(core.pow(4).mul(2)));
  shape.index = sheet.index;
  shape.setAttribute("position", sheet.attributes.position);
  shape.setAttribute("spot", new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
  shape.setAttribute("glow", new THREE.InstancedBufferAttribute(new Float32Array(glow), 3));
  shape.setAttribute("aim", new THREE.InstancedBufferAttribute(new Float32Array(aims), 2));
  shape.instanceCount = spots.length / 3;
  return Object.assign(new THREE.Mesh(shape, made), { frustumCulled: false });
};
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
  const lights = lamplight(spots, glow, aims);
  marks.name = "runway marks";
  lights.name = "runway lamps";
  marks.receiveShadow = true;
  marks.renderOrder = 7.5;
  lights.renderOrder = 13;
  scene.add(marks, lights);
  return {
    show: (away: number): void => {
      marks.visible = away < 5000;
      lights.visible = uni.uNight.value > 0.03 && away < 20000;
    },
  };
};
