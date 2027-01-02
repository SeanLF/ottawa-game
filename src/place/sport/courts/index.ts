import * as THREE from "three";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { uSeason } from "../../../base/core/shared-uniforms.ts";
import { dreamed } from "../../../base/drawing/wave.ts";
import type { Laid } from "../../street/furniture/index.ts";
import type { Fixture } from "../../street/furniture/lamps.ts";
import { kept } from "../rinks/ice-sheets.ts";
import { gates } from "./court-gates.ts";
import { bounds, type Yard, yards } from "./court-layouts.ts";
import { build, type Made } from "./court-meshes.ts";
import rules from "./courts.json" with { type: "json" };
import { players, type Stage } from "./players.ts";

interface Known {
  yard: Yard;
  x: number;
  y: number;
  made: Made | null;
  lit: Laid | null;
}
const MILD = 0.3;
export const dreamt = (x: number, y: number): boolean => dreamed(uni.uWave.value, x, y);
export const courts = (
  scene: THREE.Scene,
  height: (x: number, y: number) => number | null,
  rain: () => number,
  stage: Stage,
  lampLay?: (fixtures: readonly Fixture[]) => Laid,
) => {
  const all: Known[] = yards.map((yard, k) => ({
      yard,
      x: bounds[k].loop.mid[0],
      y: bounds[k].loop.mid[1],
      made: null,
      lit: null,
    })),
    leaves = gates(scene, dreamt),
    names = ["", " net", " wall"].map((part) => (k: number) => `court${part} ${k}`);
  const start = (known: Known, k: number): void => {
    const made = build(known.yard, height);
    if (!made) return;
    made.group.name = "court";
    scene.add(made.group);
    known.made = made;
    known.lit = lampLay ? lampLay(made.lamps) : null;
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
    known.lit?.clear();
    known.lit = null;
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
