import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { armOf } from "../../interface/command-wheel/slots.ts";
import flyers from "../flying/flyers.json" with { type: "json" };
import guns from "../games/zombies/guns.json" with { type: "json" };
import { blades } from "../melee/blades.ts";
import rides from "../player/rides.json" with { type: "json" };
import wares from "../shops/wares.json" with { type: "json" };
import { allowed, childOf, isYoung, keptFrom, mayFly, mayHold, mayRide } from "./age-limits.ts";
import { AGES, ages, facesAt } from "./ages.ts";
import { grown, pure, ready, settled, tailor } from "./appearance-recipe.ts";
import { COSTUMES } from "./costumes.ts";

const YOUNG = AGES.filter(isYoung),
  OLD = AGES.filter((a) => !isYoung(a));
test("nobody young holds a gun or a blade, whatever is added to the tables: only what is soft", () => {
  const all =
    (guns as unknown as { guns?: Record<string, { soft?: string }> }).guns ??
    (guns as unknown as Record<string, { soft?: string }>);
  assert.ok(YOUNG.length > 0);
  for (const age of YOUNG) {
    for (const id of Object.keys(blades)) assert.equal(mayHold(age, id), false, id);
    for (const [id, gun] of Object.entries(all)) if (mayHold(age, id)) assert.ok(gun.soft, id);
    assert.ok(mayHold(age, "empty") && mayHold(age, "sling"));
  }
});
test("where a grown person without a weapon would get a pistol, a child gets the slingshot", () => {
  for (const style of ["today", "solarpunk", "cyberpunk", "old"] as const)
    for (const game of ["none", "zombies"] as const)
      for (const id of ["pistol", "shotgun", "sword"] as const)
        for (const age of ["child", "toddler"] as const) assert.equal(armOf(id, style, game, age), "sling");
});
test("nothing with a motor is his to drive or to fly, and nothing that somebody else sits in", () => {
  for (const age of YOUNG) {
    for (const [id, row] of Object.entries(rides) as [
      string,
      { engine?: unknown; motor?: unknown; assist?: unknown; found?: unknown },
    ][])
      if (row.engine || row.motor || row.assist || row.found) assert.equal(mayRide(age, id), false, id);
    for (const id of ["jet", "plane", "drone", "balloon"]) {
      assert.ok(id in flyers);
      assert.equal(mayFly(age, id), false, id);
    }
    for (const id of ["bike", "scooter", "board", "skates", "skis", "dogsled"]) assert.ok(mayRide(age, id), id);
  }
  for (const age of OLD) for (const id of Object.keys(rides)) assert.ok(mayRide(age, id));
});
test("whoever becomes a child on a motorcycle or in a jet stands beside it, and keeps the rest of the world", () => {
  const was = { ride: "motorcycle", fly: "jet", who: { age: "child" as const }, hour: 9 };
  assert.deepEqual(allowed(was), { ...was, ride: "walk", fly: "arms" });
  const grownUp = { ...was, who: { age: "adult" as const } };
  assert.equal(allowed(grownUp), grownUp);
});
test("no shop sells a child wine, rounds, a car or a tattoo, but it gets an apple", () => {
  const all = Object.entries(wares.wares as unknown as Record<string, { gives: object }>).map(([id, w]) => ({
      id,
      ...w,
    })),
    sold = (id: string) => {
      const w = all.find((one) => one.id === id);
      assert.ok(w, id);
      return keptFrom("child", w);
    };
  for (const id of ["red", "beers", "ice-cider", "gummies", "rounds", "vest", "hatch", "tattoo-goose", "haircut"])
    assert.ok(sold(id), id);
  for (const id of ["apples", "cookies", "water", "squeaky"]) assert.equal(sold(id), null, id);
  assert.equal(keptFrom("adult", { id: "red", gives: { gift: true } }), null);
});
test("a child is somebody of the library from head to foot, and the grown person keeps his clothes for later", () => {
  const was = { ...ready("Female_Adult_12"), top: "Female_Adult_08", topColour: "navy" as const },
    small = grown(was, "child");
  assert.ok(facesAt("child", "woman").includes(small.face));
  assert.equal(pure(small), small.face);
  assert.equal(tailor({ ...small, costume: COSTUMES[0] }), small.face);
  assert.deepEqual(grown(small, "adult", was), settled(was));
  for (const id of [...facesAt("child", "man"), ...facesAt("child", "woman")]) assert.ok(childOf(id), id);
  assert.equal(childOf("Male_Adult_08"), null);
});
test("the shape of every costume is there for every child", {
  skip: !existsSync(new URL("../../.try/ages/ship", import.meta.url)),
}, () => {
  const models = new Set(
    (JSON.parse(readFileSync(new URL("./costumes.json", import.meta.url), "utf8")) as {
      costumes: Record<string, unknown>;
    }) &&
      JSON.stringify(JSON.parse(readFileSync(new URL("./costumes.json", import.meta.url), "utf8")))
        .match(/"model":"[^"]+"/g)
        ?.map((s) => s.slice(9, -1)),
  );
  assert.ok(models.size > 0);
  const own = [
    new URL("../../.try/ages/ship/", import.meta.url),
    new URL("../../../builder/page/models/folk/", import.meta.url),
  ];
  for (const model of models)
    for (const id of [...facesAt("child", "man"), ...facesAt("child", "woman")])
      assert.ok(
        own.some((dir) => existsSync(new URL(`${id}-${model}-near.glb`, dir))),
        `${id} ${model}`,
      );
});
assert.ok(ages.child.size < ages.teen.size);
