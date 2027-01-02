import type { Colour, Slot } from "./material-slots.ts";
import type { Frame, Mesh, Spot } from "./mesh-writer.ts";
import { inFrame, sub } from "./mesh-writer.ts";

export type Bow = { u: Spot; y: Spot; rise?: number };
export type Loop = { line: Spot[]; out: number };
function curveOf({ u: [u0, u1], y: [, top], rise = 0 }: Bow) {
  const half = (u1 - u0) / 2;
  const radius = (half * half + rise * rise) / (2 * rise);
  return { middle: (u0 + u1) / 2, centre: top - radius, radius, turn: Math.asin(Math.min(1, half / radius)) };
}
export function headOf(bow: Bow, inset = 0, steps = 16): Spot[] {
  const { u, y, rise = 0 } = bow;
  if (rise < 0.01)
    return [
      [u[0] + inset, y[1] - inset],
      [u[1] - inset, y[1] - inset],
    ];
  const { middle, centre, radius } = curveOf(bow);
  const r = radius - inset;
  const turn = Math.asin(Math.min(1, ((u[1] - u[0]) / 2 - inset) / r));
  return Array.from({ length: steps + 1 }, (_, k): Spot => {
    const a = -turn + (2 * turn * k) / steps;
    return [middle + r * Math.sin(a), centre + r * Math.cos(a)];
  });
}
export const outline = (bow: Bow, inset = 0): Spot[] => [
  [bow.u[0] + inset, bow.y[0] + inset],
  ...headOf(bow, inset),
  [bow.u[1] - inset, bow.y[0] + inset],
];
export function loft(mesh: Mesh, slot: Slot, tint: Colour, frame: Frame, loops: Loop[], closed = true) {
  for (const [k, { line, out }] of loops.slice(0, -1).entries()) {
    const { line: next, out: deep } = loops[k + 1];
    for (let n = 0; n < (closed ? line.length : line.length - 1); n++) {
      const m = (n + 1) % line.length;
      const [from, to] = [inFrame(frame, ...line[n], out), inFrame(frame, ...line[m], out)];
      const inner = [inFrame(frame, ...next[n], deep), inFrame(frame, ...next[m], deep)];
      mesh.face(slot, tint, [from, ...inner, to], undefined, sub(to, from));
    }
  }
}
export function wedge(
  mesh: Mesh,
  slot: Slot,
  tint: Colour,
  frame: Frame,
  four: Spot[],
  [back, front]: Spot,
  edge = 0.005,
) {
  const [cu, cy] = [0, 1].map((n) => four.reduce((sum, spot) => sum + spot[n], 0) / four.length);
  const small = four.map(([u, y]): Spot => {
    const share = (edge * 1.4) / Math.hypot(cu - u, cy - y);
    return [u + (cu - u) * share, y + (cy - y) * share];
  });
  mesh.face(
    slot,
    tint,
    small.map((spot) => inFrame(frame, ...spot, front)),
  );
  four.forEach((spot, k) => {
    const n = (k + 1) % four.length;
    mesh.face(slot, tint, [
      inFrame(frame, ...spot, front - edge),
      inFrame(frame, ...four[n], front - edge),
      inFrame(frame, ...small[n], front),
      inFrame(frame, ...small[k], front),
    ]);
    mesh.face(slot, tint, [
      inFrame(frame, ...spot, back),
      inFrame(frame, ...four[n], back),
      inFrame(frame, ...four[n], front - edge),
      inFrame(frame, ...spot, front - edge),
    ]);
  });
}
