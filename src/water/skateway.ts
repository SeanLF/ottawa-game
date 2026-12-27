import type { Post } from "../core/room";
import type * as THREE from "three";
import { me } from "../core/core";
import { uSheet } from "../far/look";
import { banks, beside, type Course, iceIn, stopsOf, sweptBy } from "./course";
import { kept } from "../rinks/ice";
import { uSeason } from "../winter/season";
import { cabins, onIce, postsAt, wallsAt } from "./ice";
import { stand } from "./huts";
import { keep, type Stop } from "./lane";
import { byBlock, sheet, SIZE } from "./sheet";
import { built } from "./stone";
import { CANAL, RIVER, surface } from "./surface";
import { heap } from "./sweep";

/** The canal south of the last block with water, Dow's Lake, and everything that stands on the ice from downtown to Hartwells. */
const BESIDE = 8,
  FAR = 1500,
  HUTS = 700,
  DROP = 1.15,
  PART = 24,
  COLD = 0.35,
  OVER = 0.015,
  STAND = 0.9,
  FLUSH = 0.05;
let level = 0,
  on: ((x: number, y: number) => boolean) | null = null,
  by: (x: number, y: number) => boolean = () => false;
/** The height of the still water here, or null where the skateway file knows none. */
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
/** Whether a spot lies along the edge of the canal or the lake. No fence stands there. */
export const atWater = (x: number, y: number): boolean => by(x, y);
interface Part {
  x: number;
  y: number;
  reach: number;
  make: (winter: boolean) => THREE.Object3D | null;
  end?: () => void /** A row of huts, which has its own months. */;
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
    up = new Map<Part, THREE.Object3D | null>();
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
          if (posts.length) kept.set(name, { box: boxOf(posts), posts, when: () => uSeason.value.x >= STAND });
          return h.index.length ? built(h) : null;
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
            return built(h);
          },
        });
    }
  }
  let winter: boolean | null = null;
  const drop = (p: Part): void => {
    const o = up.get(p) as THREE.Mesh | null | undefined;
    if (o) {
      scene.remove(o);
      o.geometry.dispose();
    }
    p.end?.();
    up.delete(p);
  };
  /** Puts up at most one part in a frame, the nearest first. */
  return (snow: number, month: number): void => {
    const cold = snow > COLD - FLUSH,
      up1 = stand(month),
      open1 = up1 && snow >= STAND;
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
    if (made) scene.add(made);
    up.set(next, made);
  };
};
