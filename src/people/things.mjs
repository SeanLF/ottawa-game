import { statSync } from "node:fs";
import { BufferAttribute, BufferGeometry, SphereGeometry, TorusGeometry } from "three";
import { writer } from "../../glb.mjs";
import { builder, DARK, KIND, p3, RUBBER, STEEL } from "./shapes.mjs";
import { io } from "./source.mjs";

const [to] = process.argv.slice(2), write = writer(io, true), PAINT = { kind: KIND.paint };
const slab = (b, bottom, top, colour, o) => {
  const g = new BufferGeometry(), at = [], face = (...q) => { for (const k of [0, 1, 2, 0, 2, 3]) at.push(...q[k]); };
  const [a, c] = [bottom, top].map(([w, l, y, z]) => [[-w, y, z - l], [w, y, z - l], [w, y, z + l], [-w, y, z + l]]);
  for (let k = 0; k < 4; k += 1) { const n = (k + 1) % 4; face(a[k], c[k], c[n], a[n]); }
  face(...a);
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.computeVertexNormals();
  b.add(g, colour, o);
};
const RIBS = 8, canopy = (b, r, edge, top, grow, colour, o) => {
  const at = [], rings = b.fine ? 5 : 2, across = b.fine ? 4 : 1, spot = (ring, turn) => { const t = ring / rings, rib = Math.abs(((turn * RIBS) % 1) - 0.5) * 2, sag = (1 - rib) * t * t, a = turn * Math.PI * 2, reach = r * Math.sin(t * 1.25) / Math.sin(1.25) * (1 - 0.09 * sag); return [Math.cos(a) * reach * grow, edge + (top - edge) * (Math.cos(t * 1.25) - Math.cos(1.25)) / (1 - Math.cos(1.25)) + 0.035 * sag - (1 - grow) * 0.2, Math.sin(a) * reach * grow]; };
  for (let k = 0; k < RIBS * across; k += 1) for (let ring = 0; ring < rings; ring += 1) { const [q, n] = [k / RIBS / across, (k + 1) / RIBS / across], [a, c, d, e] = [spot(ring, q), spot(ring + 1, q), spot(ring + 1, n), spot(ring, n)]; const faces = ring ? [a, e, d, a, d, c] : [a, d, c]; at.push(...(grow < 1 ? faces.reverse() : faces).flat()); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.computeVertexNormals();
  b.add(g, colour, o);
};
const pramWheel = (b, x, r, z, part) => {
  const o = { part }, side = b.at(x, r, z, 0, Math.PI / 2);
  b.add(new TorusGeometry(r - 0.016, 0.016, b.fine ? 7 : 4, b.fine ? 28 : 12), RUBBER, { ...o, m: side });
  b.tube([p3(x - 0.018, r, z), p3(x + 0.018, r, z)], 0.022, STEEL, { ...o, sides: 8 });
  for (let k = 0; k < 5; k += 1) { const a = k / 5 * Math.PI * 2; b.tube([p3(x, r, z), p3(x, r + Math.cos(a) * (r - 0.03), z + Math.sin(a) * (r - 0.03))], 0.008, STEEL, { ...o, sides: 4 }); }
};
export const PRAM = { handle: [1.0, 0], rear: [0.15, 0.3], front: [0.11, 0.98] };
const BUILD = {
  umbrella: (b) => {
    b.tube([p3(0, -0.02, 0), p3(0, 0.84, 0)], 0.006, STEEL, { sides: 6 });
    b.tube([p3(0, 0.05, 0), p3(0, -0.05, 0), p3(0, -0.12, 0), p3(0, -0.155, 0.028), p3(0, -0.12, 0.056)], 0.0125, DARK, {});
    b.tube([p3(0, 0.82, 0), p3(0, 0.875, 0)], 0.008, STEEL, { thin: 0.003, sides: 5 });
    canopy(b, 0.56, 0.56, 0.82, 1, "#ffffff", PAINT);
    canopy(b, 0.56, 0.56, 0.82, 0.985, "#8a8a8a", PAINT);
    if (b.fine) for (let k = 0; k < RIBS; k += 1) { const a = (k / RIBS) * Math.PI * 2; b.tube([p3(0, 0.52, 0), p3(Math.cos(a) * 0.27, 0.735, Math.sin(a) * 0.27)], 0.0025, STEEL, { sides: 3 }); }
  },
  bag: (b) => {
    for (const s of [1, -1]) b.tube([p3(s * 0.045, -0.155, 0.09), p3(s * 0.03, -0.05, 0.055), p3(0, 0.002, 0.03), p3(0, 0.002, -0.03), p3(s * 0.03, -0.05, -0.055), p3(s * 0.045, -0.155, -0.09)], 0.0045, "#6f6250", {});
    slab(b, [0.065, 0.15, -0.5, 0], [0.055, 0.165, -0.15, 0], "#ffffff", PAINT);
    slab(b, [0.052, 0.16, -0.19, 0], [0.052, 0.16, -0.151, 0], "#9a9a9a", PAINT);
    b.add(new SphereGeometry(0.05, 7, 5), "#4f7a35", { m: b.at(0.005, -0.15, 0.08, 0, 0, 0, [0.9, 0.8, 1.3]) });
    b.add(new SphereGeometry(0.05, 7, 5), "#d8cfbd", { m: b.at(-0.01, -0.165, -0.05, 0, 0, 0, [0.8, 1, 1.4]) });
  },
  leash: (b) => { const many = b.fine ? 10 : 4; b.tube(Array.from({ length: many + 1 }, (_, k) => p3(0, -4 * (k / many) * (1 - k / many), k / many)), 0.006, "#ffffff", PAINT); },
  pram: (b) => {
    const [hy, hz] = PRAM.handle, [rr, rz] = PRAM.rear, [fr, fz] = PRAM.front;
    b.tube([p3(-0.22, hy, hz), p3(0.22, hy, hz)], 0.0155, DARK, { sides: 10 });
    for (const s of [1, -1]) {
      b.tube([p3(s * 0.22, hy, hz), p3(s * 0.235, hy - 0.06, hz + 0.03), p3(s * 0.235, 0.56, 0.42), p3(s * 0.225, fr + 0.06, fz - 0.03)], 0.011, STEEL, {});
      b.tube([p3(s * 0.235, 0.6, 0.38), p3(s * 0.25, rr, rz)], 0.011, STEEL, { sides: 8 });
      pramWheel(b, s * 0.275, rr, rz, 1);
      pramWheel(b, s * 0.225, fr, fz, 2);
    }
    b.tube([p3(-0.27, rr, rz), p3(0.27, rr, rz)], 0.009, STEEL, { sides: 6 });
    b.box(0.36, 0.02, 0.42, DARK, 0, 0.3, 0.62);
    for (const s of [1, -1]) b.box(0.012, 0.13, 0.42, DARK, s * 0.18, 0.36, 0.62);
    b.box(0.36, 0.13, 0.012, DARK, 0, 0.36, 0.83);
    slab(b, [0.14, 0.33, 0.52, 0.7], [0.185, 0.4, 0.76, 0.7], "#ffffff", PAINT);
    b.box(0.36, 0.03, 0.42, "#ffffff", 0, 0.755, 0.88, PAINT);
    b.box(0.31, 0.02, 0.36, "#e8e2d6", 0, 0.72, 0.5);
    b.add(new SphereGeometry(0.075, b.fine ? 14 : 8, b.fine ? 10 : 6), "#c99a7e", { m: b.at(0, 0.765, 0.47) });
    b.add(new SphereGeometry(0.082, b.fine ? 14 : 8, b.fine ? 8 : 5, 0, Math.PI * 2, 0, Math.PI * 0.55), "#f1e6cf", { m: b.at(0, 0.77, 0.458, -0.7) });
    const hood = [], n = b.fine ? 10 : 5, m = b.fine ? 10 : 6, spot = (k, q) => { const a = -0.08 + (k / n) * 1.75, w = (q / m) * Math.PI, out = 0.4; return [Math.cos(w) * 0.19, 0.755 + Math.sin(w) * Math.sin(a) * out, 0.62 - Math.cos(a) * out * (0.55 + 0.45 * Math.sin(w)) + 0.0]; };
    for (let k = 0; k < n; k += 1) for (let q = 0; q < m; q += 1) { const [a, c, d, e] = [spot(k, q), spot(k + 1, q), spot(k + 1, q + 1), spot(k, q + 1)]; hood.push(...a, ...c, ...d, ...a, ...d, ...e); hood.push(...a, ...d, ...c, ...a, ...e, ...d); }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(hood), 3));
    g.computeVertexNormals();
    b.add(g, "#ffffff", PAINT);
  },
};
for (const [id, make] of Object.entries(BUILD)) for (const level of ["near", "far"]) {
  const b = builder(level === "near"), { h } = b, path = `${to}/folk/prop-${id}-${level}.glb`;
  make(b);
  const tris = await write(path, new Float32Array(h.at), new Float32Array(h.up), { COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true], _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false] }, new Uint32Array(h.index));
  console.log(id, level, tris, "tris", (statSync(path).size / 1e3).toFixed(0), "KB");
}
