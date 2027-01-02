import * as THREE from "three";
import { beside } from "../../base/core/body-collision.ts";
import { CELL, name } from "../../base/core/runtime-globals.ts";
import type { Hit } from "../../interface/browser-page/ground-cursor.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import type { Terrain } from "../../place/ground/city-blocks/terrain.ts";
import { type Ground, upright } from "./disc.ts";

const FAR = 900;
export const flooring =
  ({ height }: Terrain): Ground =>
  (x, y, near) => {
    const h = height(x, y),
      d = deckAt(x, y);
    return d !== null && (h === null || Math.abs(d - near) < Math.abs(h - near)) ? d : (h ?? near);
  };
export const aimer = (blocks: Map<string, Block>, land: Terrain, camera: THREE.PerspectiveCamera) => {
  const { height, roof } = land,
    floor = flooring(land);
  const wall = (
    from: THREE.Vector3,
    way: THREE.Vector3,
    near: number,
    far: number,
  ): { t: number; n: [number, number] } | null => {
    const mx = from.x + (way.x * (near + far)) / 2,
      my = -(from.z + (way.z * (near + far)) / 2),
      i = Math.floor(mx / CELL),
      j = Math.floor(my / CELL),
      vx = way.x,
      vy = -way.z,
      ox = from.x,
      oy = -from.z;
    let best = far,
      n: [number, number] | null = null;
    for (let a = i - 1; a <= i + 1; a += 1)
      for (let b = j - 1; b <= j + 1; b += 1) {
        const e = blocks.get(name(a, b))?.edges;
        if (e)
          for (let k = 0; k < e.length; k += 8) {
            const dx = e[k + 2] - e[k],
              dy = e[k + 3] - e[k + 1],
              cross = vx * dy - vy * dx;
            if (Math.abs(cross) < 1e-6) continue;
            const qx = e[k] - ox,
              qy = e[k + 1] - oy,
              t = (qx * dy - qy * dx) / cross,
              u = (qx * vy - qy * vx) / cross;
            if (t < near || t >= best || u < -0.002 || u > 1.002 || !beside(e, k, from.y + way.y * t)) continue;
            const l = Math.hypot(dx, dy),
              side = cross > 0 ? -1 : 1;
            best = t;
            n = [(dy / l) * side, (-dx / l) * side];
          }
      }
    return n && { t: best, n };
  };
  const lean = (x: number, y: number, up: number): [number, number, number] => {
    const here = roof(x, y, up),
      around = [
        [-0.5, 0],
        [0.5, 0],
        [0, -0.5],
        [0, 0.5],
      ].map(([a, b]) => roof(x + a, y + b, up));
    if (around.some((z) => Math.abs(z - here) > 0.7)) return [0, 1, 0];
    const n = new THREE.Vector3(around[0] - around[1], 1, around[3] - around[2]).normalize();
    return [n.x, n.y, n.z];
  };
  const ray = (from: THREE.Vector3, v: THREE.Vector3, far: number, start = 0): Hit | null => {
    const at = (t: number): [number, number, number] => [from.x + v.x * t, -(from.z + v.z * t), from.y + v.y * t];
    const meets = (t: number) => {
      const [x, y, z] = at(t),
        h = height(x, y);
      if (h === null) return "edge";
      const d = deckAt(x, y);
      if (z <= (d !== null && z > d - 1.5 ? d : h)) return "ground";
      return d === null && z - h < roof(x, y, z - h) ? "house" : null;
    };
    let was = start,
      t = Math.min(far, start + 0.2),
      what = meets(t);
    while (!what && t < far) {
      was = t;
      t = Math.min(far, t + 0.25 + t * 0.012);
      what = meets(t);
    }
    if (!what || what === "edge") return null;
    for (let k = 0; k < 8; k += 1) {
      const m = (was + t) / 2;
      if (meets(m)) t = m;
      else was = m;
    }
    const [x, y, z] = at(was);
    if (what === "house") {
      const [ix, iy] = at(t + 0.3),
        h = height(ix, iy) ?? 0;
      const up = z - h,
        top = roof(x, y, up);
      if (top > 0 && up >= top - 0.4) return { x, y, z, kind: "roof", normal: lean(x, y, up), far: was };
      const w = wall(from, v, start ? Math.max(0.2, was - 5) : was - 2.5, t + (start ? 6 : 2.5)),
        n = w?.n ?? [-v.x, v.z],
        l = Math.hypot(...n) || 1,
        [wx, wy, wz] = at(w?.t ?? was);
      return { x: wx, y: wy, z: wz, kind: "wall", normal: [n[0] / l, 0, -n[1] / l], far: w?.t ?? was };
    }
    return { x, y, z, kind: "ground", normal: upright(floor, x, y, z), far: was };
  };
  const hit = (px: number, py: number): Hit | null =>
    ray(
      camera.position,
      new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize(),
      FAR,
      0.4,
    );
  return { hit, ray, wall };
};
