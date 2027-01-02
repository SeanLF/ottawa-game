import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import kinds from "../../../../builder/kinds.json" with { type: "json" };
import type { Kind } from "../../../base/design/item-kind.ts";
import fittings from "../../buildings/interiors/fittings.json" with { type: "json" };
import { fit, type Kit, type Stuff } from "../../buildings/interiors/fittings.ts";
import { Mason } from "../../buildings/interiors/geometry-builder.ts";
import { stringBulbs } from "../props/event-prop-shapes.ts";
import { kindLight, lampOf, litAt } from "./lamps.ts";
import { glowsOf } from "./light-emitters.ts";

const bulb = (x: number, y: number, rgb = [1, 0.8, 0.5]): THREE.BufferGeometry => {
    const g = new THREE.SphereGeometry(0.05, 6, 4).translate(x, y, 0),
      n = g.attributes.position.count;
    return g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        Float32Array.from({ length: n * 3 }, (_, k) => rgb[k % 3]),
        3,
      ),
    );
  },
  hung = (...bulbs: THREE.BufferGeometry[]): THREE.Group => {
    const group = new THREE.Group();
    for (const one of bulbs) {
      const mesh = new THREE.Mesh(one);
      mesh.name = "glow";
      group.add(mesh);
    }
    return group;
  };
test("the light hangs where the bulb is", () => {
  const [light, ...rest] = glowsOf(hung(bulb(0.7, 2.2)), "fixture");
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(Math.hypot(light.at[0] - 0.7, light.at[1], light.at[2] - 2.2) - 0.05) < 1e-5);
});
test("a garland gives light along its whole length", () => {
  const lights = glowsOf(hung(...Array.from({ length: 11 }, (_, k) => bulb(k, 3))), "fixture");
  assert.equal(lights.length, 4);
  assert.ok(lights[0].at[0] < 2 && lights[3].at[0] > 8);
});
test("a dim unnamed glow and a chair have no light", () => {
  assert.deepEqual(glowsOf(hung(bulb(0, 1, [0.2, 0.6, 0.6])), "fixture"), []);
  assert.deepEqual(glowsOf(new THREE.Mesh(new THREE.BoxGeometry()), "chair"), []);
});

const model = (kind: keyof typeof fittings): THREE.Object3D => {
  const stuff: Stuff[] = [
      "stone",
      "vault",
      "trim",
      "marble",
      "carpet",
      "wood",
      "metal",
      "cloth",
      "moss",
      "ruby",
      "paint",
      "glow",
      "glass",
      "frost",
    ],
    kit = Object.fromEntries(stuff.map((name) => [name, new Mason()])) as Kit,
    [wide, deep] = fittings[kind].size;
  fit(kit, { kind, level: 1, at: [0, 0], turn: 0, wide, deep, up: 0, size: [] }, 0);
  const object = new THREE.Object3D();
  object.userData.emitters = kit.glow.emitters;
  return object;
};

test("gas flames and crystal candles emit on the ring outside the metal body", () => {
  const gas = glowsOf(model("gasolier"), "gasolier"),
    crystal = glowsOf(model("crystal"), "crystal"),
    crown = glowsOf(model("crown"), "crown");
  assert.equal(crown.length, 8);
  assert.equal(gas.length, 4);
  assert.equal(crystal.length, 9);
  for (const light of gas) {
    assert.ok(Math.abs(Math.hypot(...light.at.slice(0, 2)) - 0.75) < 1e-9);
    assert.equal(light.lumens, 200);
  }
  for (const light of crystal) {
    assert.ok(Math.abs(Math.hypot(...light.at.slice(0, 2)) - 1) < 1e-9);
    assert.equal(light.lumens, 50);
  }
});

test("string lights budget ten lumens per modelled bulb", () => {
  const object = new THREE.Object3D(),
    bulbs = stringBulbs(16, "close");
  object.userData.emitters = bulbs.map((at) => ({ at }));
  const lights = glowsOf(object, "lights_16");
  assert.equal(
    lights.reduce((sum, light) => sum + light.lumens, 0),
    bulbs.length * 10,
  );
  assert.ok(lights.length > 1 && lights.length < bulbs.length);
});

test("the portrait screen gives light by area and printed material gives none", () => {
  const [screen] = glowsOf(model("face"), "face"),
    print = new THREE.Mesh(bulb(0, 1));
  print.geometry.setAttribute(
    "dye",
    new THREE.Float32BufferAttribute(
      Array.from({ length: print.geometry.attributes.position.count }, () => [1, 1, 1, (11 * 16) / 255]).flat(),
      4,
    ),
  );
  assert.ok("kelvin" in screen);
  assert.equal(screen.kelvin, 6500);
  assert.deepEqual(screen.toward, [1, 0, 0]);
  assert.equal(screen.lumens, 100 * 4 * 2.6);
  assert.deepEqual(glowsOf(print, "board"), []);
});

test("the table lamp gives less direct light to the ground than the cobra", () => {
  const lamp = glowsOf(model("lamp_table"), "lamp_table")[0],
    cobra = kindLight((kinds as unknown as Kind[]).find(({ name }) => name === "lamp_cobra")!)!,
    onGround = (light: typeof lamp) => {
      const {
        power,
        reach,
        at: [, height],
      } = lampOf(litAt(light, [0, 0, 0], 0)[0]);
      return (power / height ** 2) * Math.max(0, 1 - (height / reach) ** 4) ** 2;
    };
  assert.equal(lamp.lumens, 450);
  assert.ok(onGround(lamp) < onGround(cobra));
});
