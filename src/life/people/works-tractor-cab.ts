import { ExtrudeGeometry, Shape, TorusGeometry, Vector2, type Vector3 } from "three";
import { type Builder, DARK, KIND, p3 } from "./shapes.ts";
import { rounded } from "./works-tractor-block.ts";
import { guards } from "./works-tractor-guards.ts";
import { AMBER, GREEN, GREEN_DEEP, STEEL_GREY } from "./works-tractor-paint.ts";

const SIDES = [-1, 1];
const pillar = (b: Builder, points: Vector3[], r = 0.034) => {
  if (b.fine) b.tube(points, r, DARK);
  else for (let k = 1; k < points.length; k += 1) b.tube([points[k - 1], points[k]], r, DARK);
};
const frame = (b: Builder) => {
  rounded(b, GREEN, { size: [1.18, 0.16, 1.32], at: [0, 1.19, -0.5], radius: 0.05 });
  b.box(1.1, 0.5, 0.08, GREEN, 0, 1.48, -1.13);
  b.box(1.06, 0.66, 0.07, GREEN, 0, 1.45, 0.11);
  for (const s of SIDES) {
    pillar(b, [p3(s * 0.585, 1.2, 0.16), p3(s * 0.6, 1.95, 0.19), p3(s * 0.575, 2.4, 0.15), p3(s * 0.53, 2.64, 0.05)]);
    pillar(b, [p3(s * 0.585, 1.2, -1.14), p3(s * 0.6, 2.1, -1.17), p3(s * 0.53, 2.64, -1.07)], 0.042);
    pillar(b, [p3(s * 0.6, 1.25, -0.59), p3(s * 0.6, 2.1, -0.6), p3(s * 0.54, 2.64, -0.58)], 0.028);
    if (b.fine) b.tube([p3(s * 0.6, 1.73, -1.15), p3(s * 0.6, 1.73, -0.59)], 0.028, DARK);
    b.box(0.014, 0.8, 0.5, "#314a52", s * 0.587, 2.16, -0.87, { kind: KIND.glass });
  }
  if (!b.fine) return;
  for (const z of [0.16, -1.15]) b.tube([p3(-0.59, 1.77, z), p3(0.59, 1.77, z)], 0.024, DARK);
};
const door = (b: Builder) => {
  for (const s of SIDES) {
    b.box(0.04, 0.42, 0.68, GREEN, s * 0.59, 1.44, -0.22);
    if (!b.fine) continue;
    pillar(
      b,
      [p3(s * 0.615, 1.2, -0.55), p3(s * 0.625, 1.66, -0.55), p3(s * 0.625, 1.66, 0.13), p3(s * 0.615, 1.2, 0.13)],
      0.014,
    );
    if (b.fine) b.tube([p3(s * 0.645, 1.56, -0.46), p3(s * 0.645, 1.56, -0.3)], 0.018, STEEL_GREY);
  }
};
const roof = (b: Builder) => {
  rounded(b, DARK, { size: [1.22, 0.07, 1.38], at: [0, 2.665, -0.49], radius: 0.03 });
  rounded(b, GREEN, { size: [1.34, 0.13, 1.52], at: [0, 2.745, -0.49], radius: 0.06 });
  if (b.fine) rounded(b, GREEN, { size: [1.06, 0.1, 1.18], at: [0, 2.805, -0.5], radius: 0.048 });
  for (const s of SIDES) {
    for (const z of [0.28, -1.26]) {
      if (b.fine) b.box(0.17, 0.085, 0.07, DARK, s * 0.46, 2.675, z);
      b.box(0.13, 0.055, 0.015, "#efeee7", s * 0.46, 2.675, z + (z > 0 ? 0.04 : -0.04), { kind: KIND.lamp });
    }
    b.box(0.09, 0.07, 0.11, AMBER, s * 0.66, 2.73, -0.4);
  }
};
const steering = (b: Builder) => {
  b.tube([p3(0, 1.3, 0.04), p3(0, 1.82, -0.2)], 0.04, DARK);
  b.add(new TorusGeometry(0.17, 0.022, 8, 24), DARK, {
    m: b.at(0, 1.84, -0.21, 1.1),
  });
  for (const x of [-0.15, 0.15]) b.tube([p3(0, 1.84, -0.21), p3(x, 1.84, -0.21)], 0.014, DARK);
};
const inside = (b: Builder) => {
  b.tube([p3(0, 1.27, -0.76), p3(0, 1.56, -0.76)], 0.08, DARK);
  rounded(b, "#3a3d40", { size: [0.46, 0.13, 0.42], at: [0, 1.6, -0.74], radius: 0.055 });
  rounded(b, "#3a3d40", { size: [0.44, 0.58, 0.12], at: [0, 1.95, -0.96], radius: 0.055 });
  rounded(b, DARK, { size: [0.54, 0.24, 0.24], at: [0, 1.73, 0.01], radius: 0.07 });
  rounded(b, DARK, { size: [0.17, 0.36, 0.66], at: [-0.4, 1.45, -0.66], radius: 0.05 });
  if (!b.fine) return;
  steering(b);
  b.box(0.2, 0.08, 0.012, STEEL_GREY, 0, 1.79, -0.114);
  for (const z of [-0.54, -0.44]) {
    b.tube([p3(-0.4, 1.62, z), p3(-0.4, 1.84, z + 0.03)], 0.014, STEEL_GREY);
    b.tube([p3(-0.4, 1.83, z + 0.03), p3(-0.4, 1.88, z + 0.035)], 0.03, AMBER);
  }
};
const steps = (b: Builder) => {
  for (const [y, x] of [
    [0.45, 0.82],
    [0.76, 0.74],
    [1.04, 0.66],
  ])
    b.box(0.26, 0.05, 0.4, DARK, x, y, -0.04);
  for (const z of b.fine ? [-0.23, 0.15] : []) b.tube([p3(0.93, 0.45, z), p3(0.62, 1.2, z)], 0.02, DARK);
  rounded(b, DARK, { size: [0.36, 0.52, 0.66], at: [-0.62, 0.82, -0.14], radius: 0.12 });
};
const fittings = (b: Builder) => {
  b.tube([p3(-0.6, 1.2, 0.33), p3(-0.6, 1.95, 0.33)], 0.105, STEEL_GREY);
  b.tube([p3(-0.6, 1.9, 0.33), p3(-0.6, 2.72, 0.33)], 0.062, DARK);
  b.tube([p3(-0.6, 2.71, 0.33), p3(-0.6, 2.84, 0.27)], 0.066, DARK);
  for (const s of SIDES) {
    if (b.fine) pillar(b, [p3(s * 0.59, 2.18, 0.19), p3(s * 0.82, 2.28, 0.3), p3(s * 0.99, 2.22, 0.3)], 0.018);
    rounded(b, DARK, { size: [0.13, 0.34, 0.09], at: [s * 1.02, 2.07, 0.3], radius: 0.035 });
    if (b.fine) b.box(0.1, 0.29, 0.008, STEEL_GREY, s * 1.02, 2.07, 0.253);
  }
};
const slow = (b: Builder) => {
  const triangle = (r: number) =>
    new Shape(
      [90, 210, 330].map((d) => new Vector2(Math.cos((d * Math.PI) / 180) * r, Math.sin((d * Math.PI) / 180) * r)),
    );
  for (const [r, depth, colour] of [
    [0.24, 0.015, "#a3251d"],
    [0.165, 0.022, "#f26a14"],
  ] as const)
    b.add(new ExtrudeGeometry(triangle(r), { depth, bevelEnabled: false }), colour, {
      m: b.at(0, 1.5, -1.175, 0, Math.PI),
    });
  b.box(0.06, 0.3, 0.02, GREEN_DEEP, 0, 1.3, -1.17);
};
export const cab = (b: Builder) => {
  frame(b);
  door(b);
  roof(b);
  inside(b);
  steps(b);
  fittings(b);
  slow(b);
  guards(b);
};
