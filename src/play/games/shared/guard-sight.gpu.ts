import * as THREE from "three";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { drain, lifts, me, uni } from "../../../base/core/runtime-globals.ts";
import { inside } from "../../../place/buildings/interiors/index.ts";
import { begin } from "../../../place/rendering/index.ts";
import { trial } from "../goose/rules.ts";
import { guards } from "./guard-sight.ts";

const FRAME = 1 / 60,
  TURNS = 30,
  AWAY = 300,
  OUT = 3000,
  VISIT = 120_000;
const picture = begin(document.createElement("canvas"));
beforeAll(async () => {
  const { real, renderer } = await picture;
  real.setSize(64, 64, false);
  lifts(renderer);
});
afterAll(async () => {
  await (await picture).real.dispose();
});

test("a goose, its guards and a gun stay whole when the mall is let go in the middle of a round", async () => {
  const { renderer } = await picture,
    mall = await inside(new THREE.Scene(), renderer, new THREE.PerspectiveCamera()),
    [door] = mall.plan.doors,
    { floor } = mall.walk.story(door.level),
    spot = { x: door.at[0], y: door.at[1], indoors: door.level },
    step = (): void => {
      uni.uT.value += FRAME;
      mall.step(FRAME, floor, 0, []);
      drain(1, Infinity);
    },
    until = (ready: boolean) =>
      expect
        .poll(
          () => {
            step();
            return mall.ready();
          },
          { timeout: VISIT, interval: 1 },
        )
        .toBe(ready);
  Object.assign(me, spot);
  mall.wants();
  await until(true);
  const gone = vi.fn(),
    shape = new THREE.BoxGeometry(),
    skin = new THREE.MeshBasicMaterial(),
    goose = new THREE.Mesh(shape, skin),
    shells = new THREE.InstancedMesh(shape, skin, 2);
  shape.addEventListener("dispose", gone);
  skin.addEventListener("dispose", gone);
  shells.addEventListener("dispose", gone);
  mall.scene.add(goose, shells);
  const round = await guards(mall.scene, mall.walk, trial.loops),
    shown = (): number => {
      let most = 0;
      for (let k = 0; k < TURNS; k += 1) {
        me.look = (k / TURNS) * Math.PI * 2;
        uni.uT.value += FRAME;
        round.draw(false);
        let now = 0;
        for (const o of mall.scene.children) if (o instanceof THREE.InstancedMesh && o.userData.person) now += o.count;
        most = Math.max(most, now);
      }
      return most;
    };
  await expect.poll(shown, { timeout: VISIT, interval: 50 }).toBeGreaterThan(0);
  Object.assign(me, { x: door.at[0] + AWAY, indoors: null });
  await until(false);
  for (let k = 0; k < OUT; k += 1) step();
  Object.assign(me, spot);
  expect.soft(goose.parent).toBe(mall.scene);
  expect.soft(shells.parent).toBe(mall.scene);
  expect.soft(gone).not.toHaveBeenCalled();
  expect.soft(shown()).toBeGreaterThan(0);
  round.stop();
  expect(mall.scene.children.some((o) => o.userData.person)).toBe(false);
}, 300_000);
