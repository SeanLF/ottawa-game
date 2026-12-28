import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  clamp,
  float,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { type Held, hold, release } from "../draw/batch";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { maskOf } from "../city/block";
import type { Terrain } from "../city/terrain";
import { CELL, me, uni } from "../core/core";
import { blend } from "../draw/wave.ts";
import { bankAt, type Near, steady } from "../road/kerb";
import { beside, type Net, trimmed } from "../road/roads";
import rules from "./winter.json";

const { rank, reach, step: PACE, look, open, broad } = rules.banks,
  GRID = 16,
  STOP = 7,
  HYDRANT = 4,
  SHAPE = [
    [-1.05, 0],
    [-0.72, 0.46],
    [-0.3, 0.93],
    [0.1, 1],
    [0.42, 0.62],
    [0.72, 0],
  ];
type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
const wave = uniform(new THREE.Vector4()).onRenderUpdate((_, self) => self.value.copy(uni.uWave.value));
const dreamAt = (p: V2): F => {
  const w = clamp(wave.z.sub(p.distance(wave.xy)).div(blend), 0, 1) as F,
    smooth = w.mul(w).mul(w.mul(-2).add(3)) as F;
  return wave.w.greaterThan(0.5).select(smooth, smooth.oneMinus()) as F;
};
const material = new Surface("snow bank", () => {
  const heap = attribute<"vec2">("heap", "vec2"),
    p = positionGeometry,
    n = mx_noise_float(p.xz.mul(2.3).add(p.y)).mul(0.5).add(0.5),
    high = heap.x.add(n.sub(0.5).mul(0.7)),
    snowy = vec3(0.78, 0.83, 0.9).mul(n.mul(0.12).add(0.9)),
    grime = mix(vec3(0.16, 0.14, 0.12), vec3(0.4, 0.38, 0.35), n),
    dirt = smoothstep(0.1, 0.85, high)
      .oneMinus()
      .mul(mix(0.35, 0.95, heap.y))
      .max(smoothstep(0.62, 0.78, n).mul(0.55).mul(heap.y)),
    sink = dreamAt(vec2(p.x, p.z.negate()))
      .mul(3)
      .add(
        float(1)
          .sub(smoothstep(0.1, 0.7, now.snow))
          .mul(2),
      );
  return {
    look: "snow",
    pixel: mix(snowy, grime, dirt) as unknown as V3,
    rough: float(0.92),
    shape: () => ({ at: vec3(p.x, p.y.sub(sink), p.z) as unknown as V3, up: normalGeometry }),
  };
});
const noise = (x: number, y: number) => {
  const h = (a: number, b: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return s - Math.floor(s);
    },
    i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    t = f * f * (3 - 2 * f),
    u = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - t) + h(i + 1, j) * t) * (1 - u) + (h(i, j + 1) * (1 - t) + h(i + 1, j + 1) * t) * u;
};
interface Side {
  kerb: (x: number, y: number) => number;
}
export const banks = (scene: THREE.Scene, land: Terrain, net: Net, feet: number[][]) => {
  const masks = new Map<string, Side | null>(),
    built = new Map<number, Held | null>(),
    paths = new Map<string, [number, number, number, number, number][]>(),
    middle = net.ways.map((w) => [(w[9] + w[w.length - 2]) / 2, (w[10] + w[w.length - 1]) / 2]),
    board = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  for (const w of feet)
    if (w[0] !== 3)
      for (let k = 6; k < w.length; k += 2) {
        const one: [number, number, number, number, number] = [
            w[k - 2],
            w[k - 1],
            w[k],
            w[k + 1],
            broad[String(w[0]) as keyof typeof broad] ?? 0,
          ],
          l = Math.hypot(one[2] - one[0], one[3] - one[1]),
          cells = new Set<string>();
        for (let s = 0; s <= l + 4; s += 4) {
          const t = Math.min(1, s / (l || 1));
          cells.add(
            `${Math.floor((one[0] + (one[2] - one[0]) * t) / GRID)},${Math.floor((one[1] + (one[3] - one[1]) * t) / GRID)}`,
          );
        }
        for (const c of cells) {
          const had = paths.get(c);
          if (had) had.push(one);
          else paths.set(c, [one]);
        }
      }
  const mask = (i: number, j: number): Side | null => {
    const key = `${i},${j}`,
      had = masks.get(key),
      t = land.at((i + 0.5) * CELL, (j + 0.5) * CELL);
    if (had !== undefined) return had;
    if (!t) return null;
    masks.set(key, null);
    maskOf(t, "drive")
      .then((b) => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }))
      .then(
        (b) => {
          if (!board) return;
          const n = (board.canvas.width = board.canvas.height = b.width);
          board.drawImage(b, 0, 0);
          b.close();
          const rgba = board.getImageData(0, 0, n, n).data,
            row = new Uint8Array(n * n);
          for (let k = 0; k < row.length; k += 1) row[k] = rgba[k * 4];
          masks.set(key, {
            kerb: (x, y) => {
              const u = Math.max(0, Math.min(n - 1.001, (x / CELL - i) * n - 0.5)),
                v = Math.max(0, Math.min(n - 1.001, (y / CELL - j) * n - 0.5)),
                a = Math.floor(u),
                c = Math.floor(v),
                p = u - a,
                q = v - c,
                o = c * n + a;
              return (
                (((row[o] * (1 - p) + row[o + 1] * p) * (1 - q) + (row[o + n] * (1 - p) + row[o + n + 1] * p) * q) /
                  255 -
                  0.50196) *
                t.kerb
              );
            },
          });
        },
        () => masks.delete(key),
      );
    return null;
  };
  const kerb = (x: number, y: number): number | null =>
    mask(Math.floor(x / CELL), Math.floor(y / CELL))?.kerb(x, y) ?? null;
  const nearest = (
    x: number,
    y: number,
    ux: number,
    uy: number,
  ): Pick<Near, "path" | "beside" | "stop" | "hydrant"> => {
    const out = { path: 99, beside: 99, stop: 99, hydrant: 99 },
      i = Math.floor(x / GRID),
      j = Math.floor(y / GRID);
    for (let a = i - 1; a <= i + 1; a += 1)
      for (let b = j - 1; b <= j + 1; b += 1)
        for (const [ax, ay, bx, by, more] of paths.get(`${a},${b}`) ?? []) {
          const dx = bx - ax,
            dy = by - ay,
            l = dx * dx + dy * dy || 1,
            t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)),
            far = Math.hypot(x - ax - dx * t, y - ay - dy * t) - more,
            along = Math.abs(dx * ux + dy * uy) / Math.sqrt(l) > 0.85;
          if (along) out.beside = Math.min(out.beside, far);
          else out.path = Math.min(out.path, far);
        }
    for (const [a, b] of [
      [-9, -9],
      [9, -9],
      [-9, 9],
      [9, 9],
    ]) {
      const rows = land.at(x + a, y + b)?.things;
      if (rows)
        for (let k = 0; k < rows.length; k += 7) {
          const what = rows[k + 3];
          if (what !== STOP && what !== HYDRANT) continue;
          const far = Math.hypot(rows[k] - x, rows[k + 1] - y);
          if (what === STOP) out.stop = Math.min(out.stop, far);
          else out.hydrant = Math.min(out.hydrant, far);
        }
    }
    return out;
  };
  const make = (id: number): THREE.Mesh | null | "later" => {
    const [a, b, f, back, wide, , , , , ...raw] = net.ways[id],
      line = trimmed(raw, net.trim[a], net.trim[b]),
      half = ((f + back) * wide) / 2,
      spots: { x: number; y: number; ux: number; uy: number; s: number }[] = [];
    let long = 0;
    for (let k = 2; k < line.length; k += 2) {
      const l = Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
      for (let s = Math.ceil(long / PACE) * PACE; s < long + l; s += PACE) {
        const t = (s - long) / l;
        spots.push({
          x: line[k - 2] + (line[k] - line[k - 2]) * t,
          y: line[k - 1] + (line[k + 1] - line[k - 1]) * t,
          ux: (line[k] - line[k - 2]) / l,
          uy: (line[k + 1] - line[k - 1]) / l,
          s,
        });
      }
      long += l;
    }
    if (spots.length < 6) return null;
    const at: number[] = [],
      heap: number[] = [],
      index: number[] = [],
      bends = beside(
        spots.flatMap((p) => [p.x, p.y]),
        1,
      );
    let waits = false;
    for (const side of [1, -1]) {
      const away = steady(
        spots.map((p, k) => {
          const nx = (bends[k * 2] - p.x) * side,
            ny = (bends[k * 2 + 1] - p.y) * side;
          let was = kerb(p.x + nx * (half - 0.6), p.y + ny * (half - 0.6));
          if (was === null) {
            waits = true;
            return NaN;
          }
          if (was < 0) return NaN;
          for (let d = half - 0.3; d < half + look; d += 0.3) {
            const now = kerb(p.x + nx * d, p.y + ny * d);
            if (now === null) {
              waits = true;
              return NaN;
            }
            if (now <= 0) return d - (0.3 * -now) / (was - now || 1);
            was = now;
          }
          return NaN;
        }),
      );
      if (waits) return "later";
      let open2 = false;
      spots.forEach((p, k) => {
        const d = away[k],
          nx = (bends[k * 2] - p.x) * side,
          ny = (bends[k * 2 + 1] - p.y) * side;
        let h = 0;
        if (!Number.isNaN(d)) {
          const x = p.x + nx * (d + 0.2),
            y = p.y + ny * (d + 0.2),
            wall = [0.5, 1, 1.5].find((q) => land.solid(x + nx * q, y + ny * q)) ?? 99;
          h = bankAt(
            rules.banks,
            {
              ...nearest(x, y, p.ux, p.uy),
              wall,
              end: Math.min(net.trim[a] ? p.s : 99, net.trim[b] ? long - p.s : 99),
            },
            0.15 + noise(x / 13, y / 13) * 0.75 + (noise(x / 3.6, y / 3.6) - 0.5) * 0.45,
          );
          if (Number.isNaN(away[k - 1] ?? 0) || Number.isNaN(away[k + 1] ?? 0)) h *= 0.25;
        }
        if (!h) {
          open2 = false;
          return;
        }
        const o = at.length / 3,
          fat = 0.62 + h * 0.5;
        SHAPE.forEach(([v, up], q) => {
          const wob = (noise(p.x * 0.45 + q * 17, p.y * 0.45) - 0.5) * 0.3,
            lift = up * h * (1 + (noise(p.x * 0.6 + q * 41, p.y * 0.6) - 1) * 0.24),
            out = d + v * fat - 0.18 + (up ? wob : wob * 0.6),
            x = p.x + nx * out,
            y = p.y + ny * out;
          at.push(x, (land.height(x, y) ?? 0) + (up ? lift : -0.09), -y);
          heap.push(up * Math.min(1, h / 0.5), 1 - (q / 5) * 0.8);
        });
        if (open2)
          for (let q = 0; q < 5; q += 1) {
            const c = o + q,
              l = c - 6;
            if (side < 0) index.push(l, c, l + 1, c, c + 1, l + 1);
            else index.push(l, l + 1, c, c, l + 1, c + 1);
          }
        open2 = true;
      });
    }
    if (!index.length) return null;
    const g = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
      .setAttribute("heap", new THREE.Float32BufferAttribute(heap, 2))
      .setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  };
  const near = net.ways.map((_, k) => k).filter((k) => net.ways[k][6] >= rank && !net.ways[k][7]);
  return {
    built,
    open,
    step: () => {
      let best = -1,
        least = me.lift > 120 ? 0 : reach;
      for (const k of near) {
        const far = Math.hypot(middle[k][0] - me.x, middle[k][1] - me.y),
          had = built.get(k);
        if (had !== undefined) {
          if (far > reach * 1.5) {
            if (had) release(had);
            built.delete(k);
          }
        } else if (far < least) {
          least = far;
          best = k;
        }
      }
      if (best < 0) return;
      const made = make(best);
      if (made === "later") return;
      built.set(best, made && hold(scene, made));
      made?.geometry.dispose();
    },
  };
};
