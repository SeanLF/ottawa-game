import { bars, glass, panel, ring, room, split } from "./joinery.ts";
import type { Layout } from "./js/facade.js";
import type { Slot } from "./material-slots.ts";
import { WHITE } from "./material-slots.ts";
import type { Spot } from "./mesh-writer.ts";
import { KIT, Mesh } from "./mesh-writer.ts";

export type WindowKind = Layout["window"]["kind"];
function sash(mesh: Mesh, w: number, h: number, style: number) {
  const wood = "shop_wood";
  const inner = ring(
    mesh,
    wood,
    { u: [-w / 2, w / 2], y: [0, h] },
    { side: 0.06, top: 0.06, bottom: 0.05 },
    [-0.13, 0],
  );
  const [low, high] = inner.y;
  const middle = (low + high) / 2;
  const [columns, rows, lower] = [
    [1, 1, 1],
    [2, 1, 2],
    [3, 2, 3],
    [2, 1, 1],
  ][style];
  const upper = ring(
    mesh,
    wood,
    { u: inner.u, y: [middle - 0.02, high] },
    { side: 0.045, top: 0.05, bottom: 0.04 },
    [-0.07, -0.03],
    "d",
  );
  const under = ring(
    mesh,
    wood,
    { u: inner.u, y: [low, middle + 0.02] },
    { side: 0.045, top: 0.04, bottom: 0.08 },
    [-0.115, -0.075],
    "t",
  );
  glass(mesh, "glass_window", upper, -0.055);
  glass(mesh, "glass_window", under, -0.1);
  bars(mesh, wood, upper, columns, rows, 0.024, [-0.055, -0.035]);
  bars(mesh, wood, under, lower, lower > 2 ? rows : 1, 0.024, [-0.1, -0.08]);
}
const PITCH = { casement: 0.75, strip: 1.15, curtain: 1.2, lattice: 0.9, slit: 9 };
function lights(mesh: Mesh, kind: Exclude<WindowKind, "sash">, w: number, h: number, style: number) {
  const wooden = kind === "casement" || kind === "lattice";
  const slot: Slot = wooden ? "shop_wood" : "painted_metal";
  const edge = wooden ? 0.06 : 0.045;
  const inner = ring(mesh, slot, { u: [-w / 2, w / 2], y: [0, h] }, { side: edge, top: edge, bottom: edge }, [-0.1, 0]);
  if (kind === "factory") {
    glass(mesh, "glass_window", inner, -0.05);
    bars(mesh, slot, inner, split(w, 0.5), split(h, 0.42), 0.028, [-0.05, -0.02]);
    return;
  }
  const transom = kind === "casement" ? [0, 0.72, 0, 0.74][style] : kind === "curtain" ? [0, 0.78, 0, 0.3][style] : 0;
  const columns = split(w, PITCH[kind]);
  const wide = (inner.u[1] - inner.u[0]) / columns;
  const at = inner.y[0] + (inner.y[1] - inner.y[0]) * transom;
  const levels: Spot[] = transom
    ? [
        [inner.y[0], at],
        [at, inner.y[1]],
      ]
    : [inner.y];
  for (let k = 0; k < columns; k++)
    for (const [n, y] of levels.entries()) {
      const u: Spot = [inner.u[0] + k * wide, inner.u[0] + (k + 1) * wide];
      const leaf = ring(mesh, slot, { u, y }, { side: 0.045, top: 0.045, bottom: 0.055 }, [-0.07, -0.02]);
      glass(mesh, "glass_window", leaf, -0.05);
      if (kind === "casement" && !n && style > 1) bars(mesh, slot, leaf, 1, style === 2 ? 3 : 2, 0.024, [-0.05, -0.03]);
    }
  if (kind === "lattice") bars(mesh, slot, inner, split(w, 0.11), 1, 0.03, [-0.02, 0.02]);
}
export function windowPiece(kind: WindowKind, w: number, h: number, style: number, clear: boolean) {
  const mesh = new Mesh();
  if (kind === "sash") sash(mesh, w, h, style);
  else lights(mesh, kind, w, h, style);
  room(mesh, { u: [-w / 2, w / 2], y: [0, h] }, -0.1, clear);
  return clear ? mesh.only((slot) => slot !== "glass_window") : mesh;
}
export type Trim = "cut_stone" | "painted_wood";
export function sill(w: number, slot: Trim) {
  const mesh = new Mesh();
  const [u0, u1] = [-w / 2 - 0.1, w / 2 + 0.1];
  const put = mesh.quad.bind(mesh, slot, WHITE, KIT);
  put([u0, -0.07, 0.07], [u1, -0.07, 0.07], [u1, -0.015, 0.07], [u0, -0.015, 0.07]);
  put([u0, -0.015, 0.07], [u1, -0.015, 0.07], [u1, 0.01, -0.22], [u0, 0.01, -0.22]);
  put([u0, -0.07, 0], [u1, -0.07, 0], [u1, -0.07, 0.07], [u0, -0.07, 0.07]);
  put([u1, -0.07, 0.07], [u1, -0.07, 0], [u1, 0, 0], [u1, -0.015, 0.07]);
  put([u0, -0.07, 0], [u0, -0.07, 0.07], [u0, -0.015, 0.07], [u0, 0, 0]);
  return mesh;
}
export function door(w: number, h: number, glazed: boolean) {
  const mesh = new Mesh();
  const wood = "shop_wood";
  const inner = ring(mesh, wood, { u: [-w / 2, w / 2], y: [0, h] }, { side: 0.07, top: 0.07, bottom: 0 }, [-0.12, 0]);
  const head = Math.min(2.1, inner.y[1] - 0.24);
  mesh.box(wood, WHITE, KIT, inner.u, [head, head + 0.07], [-0.08, -0.01], "ftd");
  glass(mesh, "glass_window", { u: inner.u, y: [head + 0.07, inner.y[1]] }, -0.06);
  const [u0, u1] = inner.u;
  const face = -0.07;
  const lock = 0.95;
  mesh.box(wood, WHITE, KIT, inner.u, [0.01, glazed ? lock : head], [face, face], "f");
  const middle = (u0 + u1) / 2;
  for (const [a, b] of [
    [u0 + 0.1, middle - 0.04],
    [middle + 0.04, u1 - 0.1],
  ]) {
    panel(mesh, wood, { u: [a, b], y: [0.2, lock - 0.1] }, face);
    if (!glazed) panel(mesh, wood, { u: [a, b], y: [lock + 0.12, head - 0.12] }, face);
  }
  if (glazed) {
    const light = ring(mesh, wood, { u: inner.u, y: [lock, head] }, { side: 0.1, top: 0.12, bottom: 0.1 }, [
      face - 0.03,
      face,
    ]);
    glass(mesh, "glass_window", light, face - 0.02);
  }
  mesh.box("brass", WHITE, KIT, [u1 - 0.09, u1 - 0.045], [1.0, 1.045], [face, face + 0.06]);
  mesh.box("cut_stone", WHITE, KIT, [-w / 2, w / 2], [-0.02, 0.02], [-0.12, 0.04], "ft");
  room(mesh, { u: [-w / 2, w / 2], y: [0, h] }, -0.12);
  return mesh;
}
export function gate(w: number, h: number) {
  const mesh = new Mesh();
  const wood = "shop_wood";
  const inner = ring(mesh, wood, { u: [-w / 2, w / 2], y: [0, h] }, { side: 0.1, top: 0.12, bottom: 0 }, [-0.1, 0]);
  mesh.box(wood, WHITE, KIT, inner.u, [0.02, inner.y[1]], [-0.08, -0.08], "f");
  for (const [a, b] of [
    [inner.u[0], -0.01],
    [0.01, inner.u[1]],
  ])
    ring(
      mesh,
      wood,
      { u: [a, b], y: [0.02, inner.y[1]] },
      { side: 0.14, top: 0.16, bottom: 0.2 },
      [-0.08, -0.04],
      "lr",
    );
  return mesh;
}
export function stoop(w: number, steps: number) {
  const mesh = new Mesh();
  const [riser, tread, landing] = [0.17, 0.28, 0.5];
  for (let k = 0; k < steps; k++) {
    const top = riser * (k + 1);
    const front = landing + (steps - 1 - k) * tread;
    mesh.box("cut_stone", WHITE, KIT, [-w / 2, w / 2], [k ? top - riser : -0.6, top], [k ? 0 : 0, front]);
  }
  return mesh;
}
export type CurtainKind = "drapes" | "net" | "blind";
function folds(mesh: Mesh, [u0, u1]: Spot, [y0, y1]: Spot, pitch: number) {
  const count = 2 * Math.max(1, Math.round((u1 - u0) / pitch / 2));
  const at = (k: number) => [u0 + ((u1 - u0) * k) / count, -0.17 - (k % 2) * 0.03] as const;
  for (let k = 0; k < count; k++) {
    const [[a, p], [b, q]] = [at(k), at(k + 1)];
    mesh.quad("curtain", WHITE, KIT, [a, y0, p], [b, y0, q], [b, y1, q], [a, y1, p]);
  }
}
export function curtain(w: number, h: number, kind: CurtainKind, size: number) {
  const mesh = new Mesh();
  const [u0, u1] = [-w / 2 + 0.05, w / 2 - 0.05];
  if (kind === "drapes") {
    const wide = (u1 - u0) * [0.18, 0.34][size];
    folds(mesh, [u0, u0 + wide], [0.03, h - 0.04], 0.07);
    folds(mesh, [u1 - wide, u1], [0.03, h - 0.04], 0.07);
  } else if (kind === "net") folds(mesh, [u0, u1], [0.03, h * [0.96, 0.52][size]], 0.12);
  else {
    const low = h * [0.4, 0.72][size];
    mesh.box("curtain", WHITE, KIT, [u0, u1], [low, h - 0.03], [-0.16, -0.16], "f");
    mesh.box("curtain", WHITE, KIT, [u0, u1], [low - 0.025, low], [-0.17, -0.15], "ftd");
  }
  return mesh;
}
