import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Vector3 } from "three";
import { frame } from "../../life/people/frame.ts";
import { rows } from "../player/move.ts";
import { AGES, ages, facesAt } from "./ages.ts";
import { choices, grown, pure, ready, recipe, settled } from "./appearance-recipe.ts";
import { type Bones, buildFor } from "./body-builds.ts";

const WIDE = frame.bones.length * 12,
  FOLK = new URL("../../../builder/page/models/folk/", import.meta.url),
  here = existsSync(new URL("me-horse.bones", FOLK));
const halves = (name: string): Uint16Array => {
  const b = readFileSync(new URL(name, FOLK));
  return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
};
const cell = (all: Uint16Array, k: number): Matrix4 =>
    new Matrix4().set(
      ...(Array.from({ length: 12 }, (_, q) => DataUtils.fromHalfFloat(all[k * 12 + q])) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ]),
      0,
      0,
      0,
      1,
    ),
  sideOf = (b: Bones) => (b === "his" ? frame.his : b === "hers" ? frame.hers : frame[b]);
test("a recipe saved before there were ages is a grown person without a cane", () => {
  const { age, cane, ...old } = ready("Male_Adult_08");
  assert.deepEqual([recipe.parse(old).age, recipe.parse(old).cane, age, cane], ["adult", false, "adult", false]);
  assert.equal(recipe.parse({ ...old, age: "ancient" }).age, "adult");
});
test("at every age there is a face for both bodies, and the choice of another age comes back to it", () => {
  for (const age of AGES.filter((one) => !ages[one].young))
    for (const body of ["man", "woman"] as const)
      for (const face of facesAt(age, body)) assert.ok(choices.faces[body].includes(face), `${age} ${face}`);
  const was = ready("Female_Adult_08"),
    old = grown(was, "older");
  assert.ok(facesAt("older", "woman").includes(old.face));
  assert.equal(old.hairColour, "grey");
  const back = grown(old, "adult", was);
  assert.deepEqual(back, was);
  assert.equal(grown(old, "teen").hairColour, "own");
});
test("only old people have a cane", () =>
  assert.deepEqual(
    [
      settled({ ...ready("Male_Adult_03"), age: "older", cane: true }).cane,
      settled({ ...ready("Male_Adult_08"), cane: true }).cane,
    ],
    [true, false],
  ));
test("a teenager of the library is still drawn from the library", () =>
  assert.equal(pure({ ...ready("Male_Adult_10"), age: "teen" }), "Male_Adult_10"));
test("an old man can still run, but slower, and no age is quicker than a grown person", () => {
  const { cruise, hurry } = rows.walk;
  assert.ok(ages.older.hurry * hurry > 4 && ages.older.hurry * hurry < hurry * 0.6);
  for (const age of AGES) assert.ok(ages[age].pace <= 1 && ages[age].hurry <= 1 && ages[age].pace * cruise > 1.2, age);
});
test("in a seat that was made for others the hands of every body and size arrive at what they hold", {
  skip: !here,
}, () => {
  const all = halves("me-horse.bones"),
    out = new Uint16Array(WIDE),
    hand = [frame.bones.indexOf("hand_l"), frame.bones.indexOf("hand_r")];
  for (const [bones, size] of [
    ["his", 0.93],
    ["hers", 0.93],
    ["girl", 0.79],
    ["boy", 0.79],
  ] as [Bones, number][])
    for (const real of [false, true]) {
      const build = buildFor(bones, size, real);
      if (!build) {
        assert.equal(real, false);
        continue;
      }
      for (let row = 0; row < 12; row += 1) {
        const from = all.subarray(row * WIDE, (row + 1) * WIDE);
        build.rewrite(from, out, 0, 1, true);
        hand.forEach((h, k) => {
          const his = new Vector3(...frame.his.palm[k]).applyMatrix4(cell(from, h)),
            own = new Vector3(...sideOf(bones).palm[k]).applyMatrix4(cell(out, h));
          assert.ok(
            his.distanceTo(own) < (real ? 0.12 : 0.03),
            `${bones} ${size} ${real} ${row}: ${his.distanceTo(own)}`,
          );
        });
      }
    }
});
