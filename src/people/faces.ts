import * as THREE from "three";
import type { Node } from "three/webgpu";
import { float, positionGeometry, step, texture, uv, vec2 } from "three/tsl";
import { image } from "../core/core";
import { way } from "../core/ways.ts";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { dreamAt } from "../draw/blocks/dream.ts";

export interface Face {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  z0: number;
  z1: number;
  file: string;
  credit: string;
  own: string;
}
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const NEAR = 240,
  FAR = 300;
export const faces = async (scene: THREE.Scene, redone: (own: number) => boolean) => {
  const list: Face[] = await fetch(way("/faces"))
      .then((r) => r.json())
      .catch(() => []),
    up = new Map<string, THREE.Mesh | null>();
  const raise = (f: Face, map: THREE.Texture) => {
    const l = Math.hypot(f.bx - f.ax, f.by - f.ay),
      nx = (f.by - f.ay) / l,
      ny = -(f.bx - f.ax) / l,
      g = new THREE.BufferGeometry(),
      at = [
        [f.ax, f.ay, f.z0],
        [f.bx, f.by, f.z0],
        [f.bx, f.by, f.z1],
        [f.ax, f.ay, f.z1],
      ].flatMap(([x, y, z]) => [x + nx * 0.06, z, -(y + ny * 0.06)]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(
        [0, 1, 2, 3].flatMap(() => [nx, 0, -ny]),
        3,
      ),
    );
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(
      g,
      new Surface(
        "face",
        () => {
          const pic = texture(map, uv()) as unknown as V4,
            dream = dreamAt(vec2(positionGeometry.x, positionGeometry.z.negate()) as unknown as V2);
          return {
            look: "cloth",
            pixel: pic.rgb.mul(0.62) as unknown as V3,
            rough: float(0.85),
            glow: pic.rgb.mul(float(0.42).sub(now.night.mul(0.36))) as unknown as V3,
            hole: pic.a.mul(step(dream, 0.45)) as unknown as Node<"float">,
          };
        },
        THREE.DoubleSide,
      ),
    );
    m.receiveShadow = true;
    m.renderOrder = 1;
    return m;
  };
  const show = (x: number, y: number) => {
    for (const f of list) {
      const away = Math.hypot((f.ax + f.bx) / 2 - x, (f.ay + f.by) / 2 - y),
        m = up.get(f.file);
      if (away < NEAR && m === undefined && !redone(Number(f.own))) {
        up.set(f.file, null);
        image(`/face/${f.file}`, true).then(
          (t) => {
            const made = raise(f, t as THREE.Texture);
            up.set(f.file, made);
            scene.add(made);
          },
          () => {},
        );
      } else if (m) m.visible = away < FAR && !redone(Number(f.own));
    }
  };
  const covers = (x: number, y: number) =>
    list.some((f) => {
      const dx = f.bx - f.ax,
        dy = f.by - f.ay,
        l = dx * dx + dy * dy || 1,
        t = ((x - f.ax) * dx + (y - f.ay) * dy) / l;
      return !redone(Number(f.own)) && t > 0 && t < 1 && Math.hypot(f.ax + dx * t - x, f.ay + dy * t - y) < 0.7;
    });
  return { show, covers, list };
};
