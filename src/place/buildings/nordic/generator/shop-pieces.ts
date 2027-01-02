import type { Rect } from "./joinery.ts";
import { bars, glass, panel, ring, split } from "./joinery.ts";
import type { Slot } from "./material-slots.ts";
import { WHITE } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { behind, inFrame, KIT, Mesh } from "./mesh-writer.ts";

export type RiserKind = "panel" | "stone" | "tile";
export type AwningPart = "whole" | "dark" | "light";
const BURIED = -0.9;
const TRANSOM = 0.55;
const AWNING = { out: 1.15, drop: 0.5, valance: 0.22, stripe: 0.31 };
export const FASCIA = { from: -0.02, to: 0.9, field: 0.03 };
export function pane(w: number, h: number, style: number) {
  const mesh = new Mesh();
  const slim = style === 2;
  const slot: Slot = slim ? "painted_metal" : "shop_wood";
  const [side, rail] = slim ? [0.028, 0.045] : [0.05, 0.075];
  const whole: Rect = { u: [-w / 2, w / 2], y: [0, h] };
  const inner = ring(mesh, slot, whole, { side, top: rail, bottom: rail }, [-0.09, 0]);
  if (slim) {
    glass(mesh, "glass_shop", inner, -0.045);
    return mesh;
  }
  const at = h - TRANSOM;
  mesh.box(slot, WHITE, KIT, inner.u, [at - 0.035, at + 0.035], [-0.09, 0.012], "ftd");
  glass(mesh, "glass_shop", { u: inner.u, y: [inner.y[0], at - 0.035] }, -0.045);
  const lights: Rect = { u: inner.u, y: [at + 0.035, inner.y[1]] };
  glass(mesh, "glass_shop", lights, -0.045);
  if (style === 0) bars(mesh, slot, lights, split(w, 0.36), 1, 0.026, [-0.045, -0.01]);
  return mesh;
}
export function shopDoor(w: number, h: number) {
  const mesh = new Mesh();
  const wood = "shop_wood";
  const inner = ring(mesh, wood, { u: [-w / 2, w / 2], y: [0, h] }, { side: 0.05, top: 0.07, bottom: 0 }, [-0.1, 0]);
  const head = Math.min(2.15, h - 0.4);
  mesh.box(wood, WHITE, KIT, inner.u, [head, head + 0.07], [-0.1, 0.012], "ftd");
  glass(mesh, "glass_shop", { u: inner.u, y: [head + 0.07, inner.y[1]] }, -0.05);
  const leaf: Rect = { u: inner.u, y: [0.012, head] };
  const light = ring(mesh, wood, leaf, { side: 0.1, top: 0.12, bottom: 0.28 }, [-0.07, -0.03]);
  glass(mesh, "glass_shop", light, -0.05);
  panel(mesh, wood, { u: [leaf.u[0] + 0.14, leaf.u[1] - 0.14], y: [0.08, 0.23] }, -0.03);
  const grip = leaf.u[1] - 0.055;
  mesh.box("brass", WHITE, KIT, [grip - 0.014, grip + 0.014], [0.9, 1.3], [0.015, 0.04]);
  for (const y of [0.93, 1.25])
    mesh.box("brass", WHITE, KIT, [grip - 0.01, grip + 0.01], [y, y + 0.02], [-0.03, 0.015], "lrtd");
  return mesh;
}
export function riser(w: number, h: number, kind: RiserKind) {
  const mesh = new Mesh();
  const slot: Slot = kind === "panel" ? "shop_wood" : kind === "stone" ? "cut_stone" : "tiled_wall";
  const u: Spot = [-w / 2, w / 2];
  const top = h - 0.06;
  mesh.box(slot, WHITE, KIT, u, [BURIED, top], [-0.04, -0.04], "f");
  mesh.box(slot, WHITE, KIT, u, [BURIED, 0.11], [-0.04, -0.015], "ft");
  const cap: Slot = kind === "panel" ? "shop_wood" : "cut_stone";
  mesh.extrude(
    cap,
    WHITE,
    KIT,
    [
      [-0.04, top],
      [0.035, top],
      [0.05, h - 0.012],
      [-0.09, h + 0.004],
    ],
    u,
  );
  if (kind !== "panel" || top < 0.28) return mesh;
  const count = split(w, 0.8);
  for (let k = 0; k < count; k++) {
    const [from, to] = [k, k + 1].map((n) => u[0] + (w * n) / count);
    const rect: Rect = { u: [from + 0.06, to - 0.06], y: [0.16, top - 0.06] };
    if (to - from > 0.2) ring(mesh, slot, rect, { side: 0.03, top: 0.03, bottom: 0.03 }, [-0.04, -0.022], "lrtd");
  }
  return mesh;
}
export function pilaster(h: number) {
  const mesh = new Mesh();
  const wood = "shop_wood";
  mesh.box(wood, WHITE, KIT, [-0.105, 0.105], [0.3, h - 0.1], [0, 0.055], "flr");
  panel(mesh, wood, { u: [-0.065, 0.065], y: [0.42, h - 0.22] }, 0.055);
  mesh.extrude(
    wood,
    WHITE,
    KIT,
    [
      [0, BURIED],
      [0.09, BURIED],
      [0.09, 0.26],
      [0.055, 0.31],
      [0, 0.31],
    ],
    [-0.13, 0.13],
  );
  mesh.extrude(
    wood,
    WHITE,
    KIT,
    [
      [0, h - 0.13],
      [0.055, h - 0.13],
      [0.085, h - 0.09],
      [0.085, h],
      [0, h],
    ],
    [-0.125, 0.125],
  );
  return mesh;
}
export function fascia(w: number) {
  const mesh = new Mesh();
  const { from, to, field } = FASCIA;
  mesh.extrude(
    "shop_wood",
    WHITE,
    KIT,
    [
      [0, from],
      [0.06, from],
      [0.06, 0.05],
      [field, 0.08],
      [field, 0.68],
      [0.07, 0.71],
      [0.09, 0.76],
      [0.2, 0.8],
      [0.23, 0.85],
      [0, to],
    ],
    [-w / 2, w / 2],
  );
  return mesh;
}
export function corbel() {
  const mesh = new Mesh();
  mesh.extrude(
    "shop_wood",
    WHITE,
    KIT,
    [
      [0, 0],
      [0.09, 0],
      [0.09, 0.06],
      [0.065, 0.1],
      [0.07, 0.2],
      [0.1, 0.33],
      [0.15, 0.46],
      [0.19, 0.6],
      [0.2, 0.74],
      [0, 0.74],
    ],
    [-0.1, 0.1],
  );
  return mesh;
}
function cloth(mesh: Mesh, slot: Slot, [u0, u1]: Spot) {
  const { out, drop, valance } = AWNING;
  const put = mesh.quad.bind(mesh, slot, WHITE, KIT);
  put([u0, -drop, out], [u1, -drop, out], [u1, 0, 0], [u0, 0, 0]);
  put([u1, -drop - 0.01, out], [u0, -drop - 0.01, out], [u0, -0.01, 0], [u1, -0.01, 0]);
  const count = Math.max(1, Math.round((u1 - u0) / AWNING.stripe));
  const wide = (u1 - u0) / count;
  const hem = Array.from({ length: count * 4 + 1 }, (_, k): Spot => {
    const swing = Math.abs(Math.sin((k * Math.PI) / 4));
    return [u0 + (k * wide) / 4, -drop - valance * (0.68 + 0.32 * swing)];
  });
  const front = { ...KIT, at: inFrame(KIT, 0, 0, out) };
  mesh.sheet(slot, WHITE, front, [...hem, [u1, -drop], [u0, -drop]], []);
  const seen = hem.map(([u, y]): Spot => [-u, y]).toReversed();
  mesh.sheet(slot, WHITE, behind(KIT, out - 0.008), [...seen, [-u0, -drop], [-u1, -drop]], []);
}
export function awning(w: number, part: AwningPart) {
  const mesh = new Mesh();
  if (part === "whole") {
    cloth(mesh, "canvas", [-w / 2, w / 2]);
    return mesh;
  }
  const count = 2 * Math.max(1, Math.round(w / AWNING.stripe / 2));
  for (let k = part === "dark" ? 0 : 1; k < count; k += 2)
    cloth(mesh, "canvas", [-w / 2 + (k * w) / count, -w / 2 + ((k + 1) * w) / count]);
  return mesh;
}
export function awningFrame(w: number) {
  const mesh = new Mesh();
  const { out, drop } = AWNING;
  const metal = "painted_metal";
  mesh.box(metal, WHITE, KIT, [-w / 2, w / 2], [-0.06, 0.05], [0, 0.1]);
  mesh.box(metal, WHITE, KIT, [-w / 2, w / 2], [-drop - 0.035, -drop - 0.005], [out - 0.045, out - 0.012], "flrtdb");
  for (const u of [-w / 2 + 0.12, w / 2 - 0.12]) {
    const [u0, u1] = [u - 0.014, u + 0.014];
    const [wall, front] = [-drop - 0.28, -drop - 0.03];
    const put = mesh.quad.bind(mesh, metal, WHITE, KIT);
    put(
      [u0, front - 0.03, out - 0.04],
      [u1, front - 0.03, out - 0.04],
      [u1, front, out - 0.04],
      [u0, front, out - 0.04],
    );
    put([u0, front, out - 0.04], [u1, front, out - 0.04], [u1, wall, 0], [u0, wall, 0]);
    put([u0, wall - 0.03, 0], [u1, wall - 0.03, 0], [u1, front - 0.03, out - 0.04], [u0, front - 0.03, out - 0.04]);
    put([u0, wall - 0.03, 0], [u0, front - 0.03, out - 0.04], [u0, front, out - 0.04], [u0, wall, 0]);
    put([u1, front - 0.03, out - 0.04], [u1, wall - 0.03, 0], [u1, wall, 0], [u1, front, out - 0.04]);
  }
  return mesh;
}
export function signArm() {
  const mesh = new Mesh();
  const iron = "iron";
  const thin = 0.014;
  mesh.box(iron, WHITE, KIT, [-thin, thin], [0, 0.03], [0, 1], "flrtd");
  mesh.box(iron, WHITE, KIT, [-0.04, 0.04], [-0.12, 0.42], [0, 0.015]);
  mesh.extrude(
    iron,
    WHITE,
    KIT,
    [
      [0, 0.34],
      [0.86, 0.03],
      [0.9, 0.03],
      [0.9, 0.045],
      [0, 0.37],
    ],
    [-thin, thin],
  );
  for (const out of [0.2, 0.84])
    mesh.box(iron, WHITE, KIT, [-0.006, 0.006], [-0.05, 0], [out - 0.006, out + 0.006], "flrb");
  return mesh;
}
