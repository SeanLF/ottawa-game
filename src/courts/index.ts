import * as THREE from "three";
import { me, uni } from "../core/core";
import { kept } from "../rinks/ice";
import { uSeason } from "../winter/season";
import { build, type Made } from "./build";
import rules from "./courts.json";
import { gates } from "./gate";
import { players, type Stage } from "./players";
import { bounds, type Yard, yards } from "./yards";

interface Known {
  yard: Yard;
  x: number;
  y: number;
  made: Made | null;
}
const MILD = 0.3;
export const dreamt = (x: number, y: number): boolean => {
  const w = uni.uWave.value;
  return Math.hypot(x - w.x, y - w.y) < w.z - 22 === w.w > 0.5;
};
export const courts = (
  scene: THREE.Scene,
  height: (x: number, y: number) => number | null,
  rain: () => number,
  stage: Stage,
) => {
  const all: Known[] = yards.map((yard, k) => ({
      yard,
      x: bounds[k].loop.mid[0],
      y: bounds[k].loop.mid[1],
      made: null,
    })),
    leaves = gates(scene, dreamt),
    names = ["", " net", " wall"].map((part) => (k: number) => `court${part} ${k}`);
  const start = (known: Known, k: number): void => {
    const made = build(known.yard, height);
    if (!made) return;
    made.group.name = "court";
    scene.add(made.group);
    known.made = made;
    const { box, posts, nets, wall } = made,
      { x, y } = known;
    kept.set(names[0](k), { box, posts });
    kept.set(names[1](k), { box, posts: nets, when: () => uSeason.value.x < MILD });
    kept.set(names[2](k), { box, posts: wall, when: () => dreamt(x, y) });
  };
  const stop = (known: Known, k: number): void => {
    if (!known.made) return;
    scene.remove(known.made.group);
    known.made.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    known.made = null;
    for (const n of names) kept.delete(n(k));
  };
  let asked = -9,
    team: Awaited<ReturnType<typeof players>> | null = null;
  players(scene, rain, stage)
    .then((made) => {
      team = made;
    })
    .catch((e) => {
      console.warn("no players", String(e));
    });
  const step = (dt: number, now: number): void => {
    if (now - asked > 0.5 || now < asked) {
      asked = now;
      for (const [k, known] of all.entries()) {
        const far = Math.hypot(known.x - me.x, known.y - me.y);
        if (known.made && far > rules.reach + 60) stop(known, k);
        else if (!known.made && far < rules.reach) {
          start(known, k);
          break;
        }
      }
    }
    leaves.step(
      all.flatMap(({ made }) => made?.gates ?? []),
      dt,
    );
    team?.(
      all.flatMap(({ made, ...known }) => (made ? [{ ...known, made }] : [])),
      dt,
    );
  };
  return Object.assign(step, { posts: leaves.posts });
};
