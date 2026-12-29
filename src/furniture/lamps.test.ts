import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { Scene, SpotLight } from "three";
import raw from "../../builder/kinds.json" with { type: "json" };
import { type Kind, kindLight } from "../design/item-kind.ts";
import { fade, lampOf, lamps, type Lit, litAt, nearest } from "./lamps.ts";

const lit = (far: number, power = 0.9, reach = 8): Lit => {
  const places = new Float32Array(16);
  places[0] = places[5] = places[10] = reach * 2;
  places.set([far, 60, -5], 12);
  return { places, tones: Float32Array.of(1, 0.8, 0.5, power), k: 0, far };
};
test("the nearest lamps burn, and a broken one does not", () => {
  const all = [lit(30), lit(5), lit(10, 0), lit(900)];
  assert.deepEqual(
    nearest(all, 2).map((l) => l.far),
    [5, 30],
  );
});
test("a street lamp hangs a few metres over its spot and reaches further than its spot is wide", () => {
  const { at, reach } = lampOf(lit(5));
  assert.ok(at[1] > 63 && at[1] < 65);
  assert.ok(reach > 8);
});
test("by day no lamp burns, at night those that stand near do", () => {
  const { lights, place, glow } = lamps(new Scene());
  place([lit(5), lit(9)]);
  glow(0, 0, 0);
  assert.equal(lights.filter((l) => l.visible).length, 0);
  glow(1, 0, 0);
  assert.equal(lights.filter((l) => l.visible && l.intensity > 0).length, 2);
});
test("walking towards a lamp lights it little by little, never at once", () => {
  const seen = Array.from({ length: 261 }, (_, k) => fade(260 - k, 260));
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 1);
  seen.slice(1).forEach((now, k) => assert.ok(now >= seen[k] && now - seen[k] < 0.03));
});

test("the light of every lamp kind reaches the ground, with old data too", () => {
  const lit = (raw as unknown as Kind[]).filter((kind) => kindLight(kind));
  assert.ok(lit.length > 5);
  for (const kind of [...lit, { name: "old row", glow: [2.2, 11, 1, "#ffe1b8"] } as unknown as Kind]) {
    const light = kindLight(kind);
    assert.ok(light);
    const { at, power, reach } = lampOf(litAt(light, [0, 0, 0], 5));
    assert.ok(at[1] > 0 && power > 0, kind.name);
    assert.ok(reach > at[1], `${kind.name} hangs ${at[1]} m high and reaches ${reach} m`);
  }
});

test("a shaded lamp shines down only, so nothing goes into the sky", () => {
  const all = (raw as unknown as Kind[]).filter((kind) => kind.light?.aim === "down");
  assert.deepEqual(all.map((kind) => kind.name).sort(), [
    "lamp_cobra",
    "lamp_low",
    "lamp_wood",
    "light_mast",
    "shelter",
  ]);
  const { lights, place, glow } = lamps(new Scene()),
    light = kindLight(all[0]);
  assert.ok(light);
  place([litAt(light, [0, 0, 0], 5)]);
  glow(1, 0, 0);
  const [burning, ...rest] = lights.filter((one) => one.visible);
  assert.equal(rest.length, 0);
  assert.ok(burning instanceof SpotLight);
  assert.ok(burning.target.position.y < burning.position.y && burning.angle < Math.PI / 2);
});

test("whatever glows also gives light, because a lit bulb over dark ground looks painted", () => {
  const home = new URL("../../builder/", import.meta.url),
    dim: Record<string, string> = { charger: "a small screen" },
    glowing = new Set(
      readdirSync(home)
        .filter((file) => /^shapes.*\.py$/.test(file))
        .flatMap((file) => readFileSync(new URL(file, home), "utf8").split(/^def /m))
        .filter((made) => made.includes("GLOW"))
        .map((made) => made.match(/^\w+/)?.[0] ?? ""),
    ),
    kinds = (raw as unknown as Kind[]).filter((kind) =>
      kind.looks.some((look) => look.parts.some(([shape]) => glowing.has(shape))),
    );
  assert.ok(kinds.length > 6);
  assert.deepEqual(
    kinds.filter((kind) => !kindLight(kind) && !dim[kind.name]).map((kind) => kind.name),
    [],
  );
});
