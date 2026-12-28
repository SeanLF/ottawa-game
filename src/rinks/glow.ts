import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  fwidth,
  max,
  min,
  mix,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  texture,
  varying,
  vec3,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { shown } from "../draw/blocks/shown.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { type Frame, type Loop, outward, type Point, pointOn, world } from "./turn.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
export type Rgb = [number, number, number];
export interface Glow {
  from: string;
  to: string;
  reach: number;
}
const CELL = 0.5;
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const readTint = (hex: string): Rgb => {
  const v = Number.parseInt(hex.replace("#", ""), 16);
  return [linear(((v >> 16) & 255) / 255), linear(((v >> 8) & 255) / 255), linear((v & 255) / 255)];
};
export const mixTint = (from: Rgb, to: Rgb, at: number): Rgb => {
  const t = Math.max(0, Math.min(1, at));
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
};
export const edgeColour = (glow: Glow, place: F): V3 => {
  const a = readTint(glow.from),
    b = readTint(glow.to),
    wave = place
      .sub(now.time.mul(0.025))
      .mul(Math.PI * 2)
      .cos()
      .mul(-0.5)
      .add(0.5) as F;
  return mix(vec3(a[0], a[1], a[2]), vec3(b[0], b[1], b[2]), wave) as V3;
};
const boardSkins = new WeakMap<Glow, Surface>();
export const boardSkin = (glow: Glow): Surface => {
  const had = boardSkins.get(glow);
  if (had) return had;
  const made = new Surface(
    "rink boards",
    () => {
      const panel = varying(attribute<"vec2">("panel", "vec2")) as V2,
        along = panel.y.div(2),
        f = along.fract(),
        edge = min(f, float(1).sub(f)) as F,
        soft = max(fwidth(along), float(0.002)) as F,
        seam = smoothstep(soft, soft.add(0.008), edge) as F,
        tint = edgeColour(glow, panel.x),
        hide = step(shown(attribute<"float">("tell", "float"), now.snow), 0.5) as F;
      return {
        look: "frost",
        pixel: mix(vec3(0.075, 0.095, 0.11), vec3(0.86, 0.89, 0.92), seam) as V3,
        glow: tint.mul(seam).mul(now.night).mul(0.8) as V3,
        shape: () => ({
          at: positionGeometry.sub(vec3(0, hide.mul(900), 0)) as V3,
          up: normalGeometry,
        }),
      };
    },
    THREE.DoubleSide,
  );
  boardSkins.set(glow, made);
  return made;
};
type Spot = [number, number, number];
interface MeshData {
  at: number[];
  up: number[];
  panel: number[];
  tell: number[];
  index: number[];
}
interface BoardForm {
  thick: number;
  tall: number;
  level: number;
  ground: (x: number, y: number) => number;
  skip: (mid: number) => boolean;
}
const quad = (
  out: MeshData,
  spots: [Spot, Spot, Spot, Spot],
  normal: [number, number, number],
  panels: [[number, number], [number, number]],
  show: number,
) => {
  const base = out.at.length / 3;
  for (const [k, [x, y, z]] of spots.entries()) {
    const panel = k === 0 || k === 3 ? panels[0] : panels[1];
    out.at.push(x, z, -y);
    out.up.push(normal[0], normal[1], normal[2]);
    out.panel.push(panel[0], panel[1]);
    out.tell.push(show);
  }
  out.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
};
const beamFaces = (
  out: MeshData,
  a: Point,
  b: Point,
  form: { low: number; top: number; thick: number; s: [number, number]; long: number },
  show: number,
) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy) || 1,
    ux = -dy / len,
    uy = dx / len,
    nx = (ux * form.thick) / 2,
    ny = (uy * form.thick) / 2,
    pan = form.s.map((s): [number, number] => [s / form.long, s]) as [[number, number], [number, number]],
    corner = (p: Point, side: number, z: number): Spot => [p[0] + nx * side, p[1] + ny * side, z];
  for (const side of [-1, 1])
    quad(
      out,
      [corner(a, side, form.low), corner(b, side, form.low), corner(b, side, form.top), corner(a, side, form.top)],
      [ux * side, 0, -uy * side],
      pan,
      show,
    );
  quad(
    out,
    [corner(a, -1, form.top), corner(b, -1, form.top), corner(b, 1, form.top), corner(a, 1, form.top)],
    [0, 1, 0],
    pan,
    show,
  );
  quad(
    out,
    [corner(a, 1, form.low), corner(b, 1, form.low), corner(b, -1, form.low), corner(a, -1, form.low)],
    [0, -1, 0],
    pan,
    show,
  );
  quad(
    out,
    [corner(a, 1, form.low), corner(a, -1, form.low), corner(a, -1, form.top), corner(a, 1, form.top)],
    [-dx / len, 0, dy / len],
    [pan[0], pan[0]],
    show,
  );
  quad(
    out,
    [corner(b, -1, form.low), corner(b, 1, form.low), corner(b, 1, form.top), corner(b, -1, form.top)],
    [dx / len, 0, -dy / len],
    [pan[1], pan[1]],
    show,
  );
};
export const boardMesh = (loop: Loop, glow: Glow, form: BoardForm, show: number): THREE.Mesh => {
  const out: MeshData = { at: [], up: [], panel: [], tell: [], index: [] },
    n = Math.round(loop.long);
  for (let k = 0; k < n; k += 1) {
    const s = (k * loop.long) / n,
      t = ((k + 1) * loop.long) / n;
    if (form.skip((s + t) / 2)) continue;
    const [a, b] = [s, t].map((v): Point => {
        const [x, y] = pointOn(loop, v),
          [ox, oy] = outward(loop, v);
        return [x + (ox * form.thick) / 2, y + (oy * form.thick) / 2];
      }),
      low = Math.min(form.ground(a[0], a[1]), form.ground(b[0], b[1]), form.level) - 0.25;
    beamFaces(out, a, b, { low, top: form.level + form.tall, thick: form.thick, s: [s, t], long: loop.long }, show);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out.at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(out.up, 3));
  g.setAttribute("panel", new THREE.Float32BufferAttribute(out.panel, 2));
  g.setAttribute("tell", new THREE.Float32BufferAttribute(out.tell, 1));
  g.setIndex(out.index);
  const m = new THREE.Mesh(g, boardSkin(glow));
  m.castShadow = m.receiveShadow = true;
  return m;
};
const nearLoop = (loop: Loop, x: number, y: number): [number, number] => {
  let best = Infinity,
    along = 0;
  const at = loop.at,
    n = at.length;
  for (let k = 0; k < n; k += 1) {
    const [ax, ay] = at[k],
      [bx, by] = at[(k + 1) % n],
      dx = bx - ax,
      dy = by - ay,
      len = dx * dx + dy * dy || 1,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)),
      far = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (far < best) {
      best = far;
      along = (k + t) / n;
    }
  }
  return [best, along];
};
const fieldRows = (loop: Loop, frame: Frame, glow: Glow, w: number, h: number): Uint8Array => {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j += 1)
    for (let i = 0; i < w; i += 1) {
      const u = ((i + 0.5) / w - 0.5) * frame.long,
        v = ((j + 0.5) / h - 0.5) * frame.wide,
        [x, y] = world(frame, u, v),
        [d, place] = nearLoop(loop, x, y),
        o = (j * w + i) * 4;
      data[o] = Math.round(255 * Math.min(1, d / glow.reach));
      data[o + 1] = Math.round(255 * place);
      data[o + 3] = 255;
    }
  return data;
};
const fields = new WeakMap<Loop, { glow: Glow; map: THREE.DataTexture }>();
export const edgeField = (loop: Loop, frame: Frame, glow: Glow): THREE.DataTexture => {
  const had = fields.get(loop);
  if (had && had.glow === glow) return had.map;
  const w = Math.max(2, Math.ceil(frame.long / CELL)),
    h = Math.max(2, Math.ceil(frame.wide / CELL)),
    map = new THREE.DataTexture(fieldRows(loop, frame, glow, w, h), w, h, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.flipY = false;
  map.needsUpdate = true;
  fields.set(loop, { glow, map });
  return map;
};
export const spillAt = (map: THREE.Texture, place: V2): { far: F; where: F } => {
  const field = texture(map, place) as Node<"vec4">;
  return { far: field.r as F, where: field.g as F };
};
