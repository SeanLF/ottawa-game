import * as THREE from "three";
import { CELL, patch } from "./core";
import told from "./signs.json";

export type Sign = [ax: number, ay: number, bx: number, by: number, base: number, top: number, name: string, sort: string];
interface Holder { i: number; j: number; signs?: Sign[]; sign: THREE.Mesh | null; group: THREE.Group }
type Spot = [x: number, y: number, z: number];
type At = (x: number, y: number) => boolean;
const NEAR = 190, LONG = 512, HIGH = 64, ACROSS = 4;
const count = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + (c.codePointAt(0) ?? 0)) % 99991; return h; };
export const styleOf = (sort: string, name: string) => {
  const kind = sort.split("/").pop() ?? "", fits = told.filter((s) => s.for.some((w) => w && kind.includes(w)));
  return fits[count(name) % (fits.length || 1)] ?? told[told.length - 1];
};
const material = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55 }), "sign", "attribute vec3 board; attribute vec3 ink; attribute vec3 cell; varying vec3 vBoard; varying vec3 vInk; varying vec3 vCell; varying float vDream;", "vBoard = board; vInk = ink; vCell = cell; vDream = dreamAt(vec2(position.x, -position.z));", "varying vec3 vBoard; varying vec3 vInk; varying vec3 vCell; varying float vDream; uniform sampler2D names;", {
  color_fragment: "if (vDream > 0.45) discard; float ink1 = vCell.z > 0.5 ? texture2D(names, vCell.xy).r : 0.0; vec3 c1 = vCell.z > 0.5 ? mix(vBoard, vInk, ink1) : vCell.z > -0.5 ? vBoard : mix(vBoard, vBoard * 0.55 + vInk * 0.42, step(0.5, fract(vCell.x / 0.62))); diffuseColor.rgb = c1;",
  emissivemap_fragment: "totalEmissiveRadiance += diffuseColor.rgb * (vCell.z > 0.5 ? (0.12 + 0.95 * uNight) * ink1 : vCell.z > -0.5 ? 0.10 * uNight : vCell.z < -0.5 ? 0.07 : 0.0);",
});
export const draw = (list: Sign[]) => {
  const canvas = document.createElement("canvas"), tall = Math.ceil(list.length / ACROSS) * HIGH, ends: number[] = [];
  canvas.width = LONG * ACROSS;
  canvas.height = tall;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, tall);
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  list.forEach(([, , , , , , name, sort], k) => {
    const s = styleOf(sort, name), text = s.case === "upper" ? name.toUpperCase() : name;
    g.font = s.font;
    const wide = Math.min(g.measureText(text).width, LONG - 12);
    g.fillText(text, (k % ACROSS) * LONG + 6, Math.floor(k / ACROSS) * HIGH + HIGH / 2 + 2, LONG - 12);
    ends.push(wide + 12);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.format = THREE.RedFormat;
  t.anisotropy = 8;
  t.flipY = false;
  return { t, ends, tall };
};
const build = (list: Sign[], bare: At) => {
  const { t, ends, tall } = draw(list), at: number[] = [], up: number[] = [], board: number[] = [], ink: number[] = [], cell: number[] = [], index: number[] = [];
  const quad = (p: Spot[], n: Spot, look: [number, number, number][], b: number[], i: number[]) => {
    const o = at.length / 3;
    p.forEach(([x, y, z], k) => { at.push(x, z, -y); up.push(n[0], n[2], -n[1]); board.push(...b); ink.push(...i); cell.push(...look[k]); });
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  list.forEach(([ax, ay, bx, by, base, top, name, sort], k) => {
    const s = styleOf(sort, name), l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, nx = uy, ny = -ux, first = Math.min(4.2, Math.max(2.5, top - 0.5)), low = base + Math.min(first - 1.05, 3) + 0.13, high = low + 0.62, room = l - 0.4, u0 = (k % ACROSS) * LONG / (LONG * ACROSS), v0 = Math.floor(k / ACROSS) * HIGH / tall, long = ends[k] / (LONG * ACROSS), h = HIGH / tall;
    const p = (u: number, out: number, z: number): Spot => [ax + ux * u + nx * out, ay + uy * u + ny * out, z], n: Spot = [nx, ny, 0], none: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
    quad([p(0.2, 0.09, low), p(l - 0.2, 0.09, low), p(l - 0.2, 0.09, high), p(0.2, 0.09, high)], n, none, s.board, s.ink);
    quad([p(0.2, 0, high), p(l - 0.2, 0, high), p(l - 0.2, 0.09, high), p(0.2, 0.09, high)], [0, 0, 1], none, s.board, s.ink);
    const size = Math.min(0.54, (room - 0.2) / ends[k] * HIGH), wide = ends[k] / HIGH * size, mid = l / 2, c = (low + high) / 2;
    quad([p(mid - wide / 2, 0.1, c - size / 2), p(mid + wide / 2, 0.1, c - size / 2), p(mid + wide / 2, 0.1, c + size / 2), p(mid - wide / 2, 0.1, c + size / 2)], n, [[u0, v0 + h, 1], [u0 + long, v0 + h, 1], [u0 + long, v0, 1], [u0, v0, 1]], s.board, s.ink);
    const luck = count(name);
    if (s.awning && luck % 5 < 2 && l > 3 && !bare((ax + bx) / 2, (ay + by) / 2)) {
      const out = 1.25, lip = low - 0.72, a = low - 0.06;
      quad([p(0.25, out, lip), p(l - 0.25, out, lip), p(l - 0.25, 0.08, a), p(0.25, 0.08, a)], [nx * 0.5, ny * 0.5, 0.86], [[0, 0, -1], [l, 0, -1], [l, 1, -1], [0, 1, -1]], s.awning, [0.8, 0.75, 0.64]);
      quad([p(0.25, out, lip - 0.22), p(l - 0.25, out, lip - 0.22), p(l - 0.25, out, lip), p(0.25, out, lip)], n, [[0, 0, -1], [l, 0, -1], [l, 1, -1], [0, 1, -1]], s.awning, [0.8, 0.75, 0.64]);
    } else if (luck % 5 < 4) {
      const z0 = high + 0.25, w = 1.05, t1 = Math.min(0.42, w * 0.92 / ends[k] * HIGH), w1 = ends[k] / HIGH * t1, tallB = Math.max(0.42, t1 + 0.16), u = l * 0.5;
      for (const side of [-0.03, 0.03]) {
        const m: Spot = [ux * Math.sign(side), uy * Math.sign(side), 0], q = (o: number, z: number, more = 0): Spot => [ax + ux * (u + side + more * Math.sign(side)) + nx * o, ay + uy * (u + side + more * Math.sign(side)) + ny * o, z], from = side > 0 ? 0.25 : 0.25 + w, to = side > 0 ? 0.25 + w : 0.25, a = 0.25 + w / 2 + (side > 0 ? 1 : -1) * w1 / 2, b = 0.25 + w / 2 + (side > 0 ? -1 : 1) * w1 / 2, c1 = z0 + tallB / 2;
        quad([q(from, z0), q(to, z0), q(to, z0 + tallB), q(from, z0 + tallB)], m, none, s.board, s.ink);
        quad([q(a, c1 - t1 / 2, 0.006), q(b, c1 - t1 / 2, 0.006), q(b, c1 + t1 / 2, 0.006), q(a, c1 + t1 / 2, 0.006)], m, [[u0, v0 + h, 1], [u0 + long, v0 + h, 1], [u0 + long, v0, 1], [u0, v0, 1]], s.board, s.ink);
      }
      quad([p(u - 0.02, 0, z0 + tallB + 0.03), p(u + 0.02, 0, z0 + tallB + 0.03), p(u + 0.02, 1.35, z0 + tallB + 0.03), p(u - 0.02, 1.35, z0 + tallB + 0.03)], [0, 0, 1], none, [0.03, 0.03, 0.03], s.ink);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [n, a] of [["position", at], ["normal", up], ["board", board], ["ink", ink], ["cell", cell]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material.clone());
  const old = material.onBeforeCompile;
  m.material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => { old.call(material, shader, r); shader.uniforms.names = { value: t }; };
  m.material.customProgramCacheKey = material.customProgramCacheKey;
  m.castShadow = m.receiveShadow = true;
  m.userData.done = () => { t.dispose(); g.dispose(); m.material.dispose(); };
  return m;
};
export const signs = (tile: Holder, x: number, y: number, covers: At, bare: At) => {
  if (!tile.signs?.length) return;
  const far = Math.hypot(Math.max(tile.i * CELL - x, 0, x - (tile.i + 1) * CELL), Math.max(tile.j * CELL - y, 0, y - (tile.j + 1) * CELL));
  if (!tile.sign && far < NEAR) { const list = tile.signs.filter(([ax, ay, bx, by]) => !covers((ax + bx) / 2, (ay + by) / 2)); if (!list.length) return; tile.sign = build(list, bare); tile.group.add(tile.sign); }
  else if (tile.sign && far > NEAR + 40) { tile.group.remove(tile.sign); tile.sign.userData.done(); tile.sign = null; }
};
