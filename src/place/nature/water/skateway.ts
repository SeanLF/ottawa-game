import type * as THREE from "three";
import { openIce } from "../../../base/contracts/surfaces.ts";
import type { Post } from "../../../base/core/body-collision.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { type Held, release } from "../../../base/drawing/batch.ts";
import { kept } from "../../sport/rinks/ice-sheets.ts";
import { uSheet } from "../distance/look.ts";
import type { Heap } from "./extruded-banks.ts";
import { heap } from "./extruded-banks.ts";
import { byBlock, SIZE, sheet } from "./shallow-grid.ts";
import { placed } from "./shore-meshes.ts";
import { cabins, onIce, postsAt, wallsAt } from "./skate-facilities.ts";
import { stand } from "./skate-huts.ts";
import { banks, beside, type Course, iceIn, stopsOf, sweptBy } from "./skating-course.ts";
import { keep, type Stop } from "./skating-lanes.ts";
import { CANAL, RIVER, surface } from "./surface-material.ts";

const BESIDE = 8,
  FAR = 1500,
  HUTS = 700,
  DROP = 1.15,
  PART = 24,
  COLD = 0.35,
  OVER = 0.015,
  FLUSH = 0.05;
let level = 0,
  on: ((x: number, y: number) => boolean) | null = null,
  by: (x: number, y: number) => boolean = () => false;
export const pondAt = (x: number, y: number): number | null => (on?.(x, y) ? level : null);
export const skateway = import("./skateway-1.json").then((m) => {
  const course = m.default as unknown as Course,
    stops = stopsOf(course);
  level = course.level;
  on = iceIn(course);
  by = beside(course.shore, BESIDE);
  const all = course.ice.flat(),
    xs = all.map(([x]) => x),
    ys = all.map(([, y]) => y);
  uSheet.value.set(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  keep(stops);
  return { course, stops };
});
export const atWater = (x: number, y: number): boolean => by(x, y);
interface Part {
  x: number;
  y: number;
  reach: number;
  make: (winter: boolean) => THREE.Object3D | Heap | null;
  end?: () => void;
  hut?: true;
}
const boxOf = (posts: Post[]): [number, number, number, number] => {
  const xs = posts.map((p) => p.x),
    ys = posts.map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
export const laid = async (scene: THREE.Scene) => {
  let stood = false,
    open = false;
  const { course, stops } = await skateway,
    swept = sweptBy(stops),
    parts: Part[] = [],
    up = new Map<Part, THREE.Object3D | Held | null>();
  for (const [key, tris] of byBlock(course.ice)) {
    const [i, j] = key.split(",").map(Number);
    parts.push({
      x: (i + 0.5) * SIZE,
      y: (j + 0.5) * SIZE,
      reach: FAR,
      make: (winter) => {
        const { rows, index } = sheet(tris, (x, y) => {
          const far = banks(course.shore, x, y),
            sides = winter ? swept(x, y) : [far, far];
          return [level + OVER, far, winter ? CANAL : RIVER, 0, ...sides, 0];
        });
        return surface(rows, index, []);
      },
    });
  }
  for (const { line } of course.lines) {
    const mine = stops.filter((n) => n.line === line);
    for (let k = 0; k < mine.length; k += PART) {
      const some: Stop[] = mine.slice(k, k + PART),
        mid = some[some.length >> 1],
        name = `skateway ${line}:${k}`,
        posts = some.flatMap(postsAt),
        walls = some.flatMap(wallsAt);
      parts.push({
        x: mid.x,
        y: mid.y,
        reach: HUTS,
        end: () => {
          kept.delete(name);
        },
        make: () => {
          const h = heap();
          onIce(h, some);
          if (posts.length) kept.set(name, { box: boxOf(posts), posts, when: () => openIce(uSeason.value.x) });
          return h.index.length ? h : null;
        },
      });
      if (walls.length)
        parts.push({
          x: mid.x,
          y: mid.y,
          reach: HUTS,
          hut: true,
          end: () => {
            kept.delete(`huts ${name}`);
          },
          make: () => {
            if (!stood) return null;
            const h = heap();
            cabins(h, some, open);
            kept.set(`huts ${name}`, { box: boxOf(walls), posts: walls });
            return h;
          },
        });
    }
  }
  let winter: boolean | null = null;
  const drop = (p: Part): void => {
    const o = up.get(p);
    if (o && "bed" in o) release(o as Held);
    else if (o) {
      const mesh = o as THREE.Mesh;
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
    p.end?.();
    up.delete(p);
  };
  return (snow: number, month: number): void => {
    const cold = snow > COLD - FLUSH,
      up1 = stand(month),
      open1 = up1 && openIce(snow);
    if (up1 !== stood || open1 !== open) {
      stood = up1;
      open = open1;
      for (const [p] of [...up]) if (p.hut) drop(p);
    }
    if (cold !== winter) {
      winter = cold;
      for (const p of [...up.keys()]) drop(p);
    }
    let next: Part | null = null,
      near = Infinity;
    for (const p of parts) {
      const far = Math.hypot(p.x - me.x, p.y - me.y);
      if (up.has(p)) {
        if (far > p.reach * DROP) drop(p);
      } else if (far < p.reach && far < near) {
        next = p;
        near = far;
      }
    }
    if (!next) return;
    const made = next.make(cold);
    if (made && "at" in made) up.set(next, placed(scene, made as Heap));
    else {
      if (made) scene.add(made as THREE.Object3D);
      up.set(next, made as THREE.Object3D | null);
    }
  };
};
