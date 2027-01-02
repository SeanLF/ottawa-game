import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { PointLight, Scene, SpotLight } from "three";
import raw from "../../../../builder/kinds.json" with { type: "json" };
import type { Kind } from "../../../base/design/item-kind.ts";
import rules from "./lamps.json" with { type: "json" };
import {
  fade,
  joined,
  kindLight,
  type Lamp,
  type Lit,
  lampOf,
  lamps,
  lampTone,
  lightParts,
  litAt,
  nearest,
} from "./lamps.ts";
import { POOL } from "./part-layout.ts";
import { standing } from "./random-picks.ts";

const groundLight = ({ at, power, reach }: Pick<Lamp, "at" | "power" | "reach">): number =>
  (power / at[1] ** 2) * Math.max(0, 1 - (at[1] / reach) ** 4) ** 2;

const lit = (far: number, candela = 8): Lit => {
  const places = new Float32Array(16);
  places.set([far, 63.5, -5], 12);
  return { places, tones: Float32Array.of(1, 0.8, 0.5, candela), k: 0, far };
};
test("the nearest lamps burn, and a broken one does not", () => {
  const all = [lit(30), lit(5), lit(10, 0), lit(900)];
  assert.deepEqual(
    nearest(all, 2).map((l) => l.far),
    [5, 30],
  );
});
test("a packed lamp preserves its position and derives its reach from candela", () => {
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
test("daylight skips the street lamp matrices and dusk refreshes them", () => {
  const scene = new Scene(),
    { lights, place, glow } = lamps(scene);
  place([lit(5)]);
  scene.updateMatrixWorld();
  let updates = 0;
  const light = lights[0],
    update = light.updateMatrixWorld.bind(light);
  light.updateMatrixWorld = (force) => {
    updates += 1;
    update(force);
  };
  glow(0, 0, 0);
  scene.updateMatrixWorld();
  assert.equal(updates, 0);
  glow(1, 0, 0);
  scene.updateMatrixWorld();
  assert.equal(updates, 1);
  assert.equal(light.matrixWorld.elements[12], 5);
  assert.equal(light.visible, true);
  glow(0, 0, 0);
  scene.updateMatrixWorld();
  assert.equal(updates, 1);
  assert.equal(light.visible, false);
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
    const { at, power, reach } = lampOf(litAt(light, [0, 0, 0], 5)[0]);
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
    light = kindLight(all.find(({ name }) => name === "lamp_cobra")!);
  assert.ok(light);
  place(litAt(light, [0, 0, 0], 5));
  glow(1, 0, 0);
  const [burning, ...rest] = lights.filter((one) => one.visible);
  assert.equal(rest.length, 0);
  assert.ok(burning instanceof SpotLight);
  assert.ok(burning.target.position.y < burning.position.y && burning.angle < Math.PI / 2);
});

test("whatever glows also gives light, because a lit bulb over dark ground looks painted", () => {
  const home = new URL("../../../../builder/", import.meta.url),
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

test("the shelter bar divides its output across three lights in the gallery and street", () => {
  const shelter = (raw as unknown as Kind[]).find(({ name }) => name === "shelter")!,
    light = kindLight(shelter)!,
    lamps = litAt(light, [10, 0, 20], 5, -Math.PI / 2).map(lampOf),
    pools = standing([shelter], [[0, 10, -20, -Math.PI / 2, 0]]).parts.filter(({ shape }) => shape === POOL),
    flux = new SpotLight(0xffffff, 0);
  assert.equal(lamps.length, 3);
  assert.equal(pools.length, 3);
  assert.deepEqual(
    pools.map(({ lightEdge }) => Boolean(lightEdge)),
    [true, false, true],
  );
  for (const [k, lamp] of lamps.entries()) {
    assert.ok(Math.abs(lamp.at[0] - (10 + ((k - 1) * 2.6) / 3)) < 1e-5);
    assert.ok(Math.abs(lamp.at[2] - 19.92) < 1e-5);
    assert.ok(Math.abs(lamp.at[0] - pools[k].x) < 1e-5);
    assert.ok(Math.abs(lamp.at[1] - pools[k].up - pools[k].lightHeight!) < 1e-5);
    assert.ok(Math.abs(lamp.at[2] + pools[k].y) < 1e-5);
    flux.intensity += pools[k].tone[3];
  }
  assert.ok(Math.abs(flux.power - light.lumens) < 1e-9);
  assert.ok(
    Math.abs((lamps.reduce((sum, lamp) => sum + lamp.power, 0) / rules.exposure) * Math.PI - light.lumens) < 1e-3,
  );
});

test("the call post keeps its blue channel and uses the point-light conversion", () => {
  const light = kindLight((raw as unknown as Kind[]).find(({ name }) => name === "call_post")!)!,
    [r, g, b, candela] = lampTone(light),
    point = new PointLight();
  point.power = 60;
  assert.equal(candela, point.intensity);
  assert.ok(b > 3 * g && g > r);
});

test("the cobra keeps its direct ground brightness at the existing mounting height", () => {
  const light = kindLight((raw as unknown as Kind[]).find(({ name }) => name === "lamp_cobra")!)!,
    [lit] = litAt(light, [0, 0, 0], 5),
    cobra = lampOf(lit),
    h = cobra.at[1],
    previousPower = 48 * (h / (8 * 0.46)) ** 2,
    previousGroundLight = groundLight({ at: cobra.at, reach: 11 * 2.6, power: previousPower });
  assert.ok(Math.abs(groundLight(cobra) / previousGroundLight - 1) < 0.01);
});

test("no lamp reaches so far that a street full of them overflows the lights of one tile", () => {
  assert.equal(lampOf({ ...lit(5), tones: Float32Array.of(1, 1, 1, 1e6), k: 0 }).reach, 40);
});

test("every multi-headed lamp gives one light per head, with its lumens divided over them", () => {
  const multi = (raw as unknown as Kind[]).filter((kind) => kind.light && "heads" in kind.light && kind.light.heads);
  assert.ok(multi.length >= 2);
  for (const kind of multi) {
    const light = kindLight(kind)!,
      parts = lightParts(light);
    assert.equal(parts.length, kind.light!.heads!.length, kind.name);
    assert.ok(Math.abs(parts.reduce((sum, part) => sum + part.lumens, 0) - light.lumens) < 1e-9, kind.name);
  }
});

test("the globes of a far post burn as one light of the same power, those of a near post each for itself", () => {
  const globes = (far: number): Lit[] =>
    [0, 0.3, 0.6, 0.9].map((dx) => {
      const one = lit(far);
      one.places[12] = 30 + dx;
      return one;
    });
  const each = lampOf(lit(5)).power,
    [far, ...rest] = joined(globes(60));
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(far.power - 4 * each) < 1e-9 && far.reach === lampOf(lit(5)).reach);
  assert.ok(Math.abs(far.at[0] - 30.45) < 1e-5);
  assert.equal(joined(globes(8)).length, 4);
});

test("a lamp keeps its own power in the very frame the lights are dealt out anew", () => {
  const set = lamps(new Scene()),
    weak = lit(10, 2),
    strong = lit(30, 40),
    powerAt = (x: number): number =>
      set.lights.filter((l) => l.visible && l.position.x === x).reduce((sum, l) => sum + l.intensity, 0);
  set.place([weak, strong]);
  set.glow(1, 0, 5);
  const [before, after] = [powerAt(10), powerAt(30)];
  set.place([
    { ...weak, far: 30 },
    { ...strong, far: 10 },
  ]);
  assert.ok(before > 0 && after > before);
  assert.deepEqual([powerAt(10), powerAt(30)], [before, after]);
});
