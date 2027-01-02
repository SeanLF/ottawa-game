import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { STYLES } from "../../base/contracts/city.ts";
import { all, known, pages } from "../../interface/command-wheel/slots.ts";
import { KINDS } from "../../life/aircraft/helicopter-kinds.ts";
import { isBoat } from "../../place/nature/water/boat-rules.ts";
import { workModel } from "../../place/street/street-life/works.ts";
import { packed, unpacked } from "../saves/rules.ts";
import { firstOf, gained, keptAt, lost, opened, slotOf } from "./garage.ts";
import { rides } from "./vehicle-theft.ts";

const mine = [...all.values()].filter((s) => s.found);
test("every make with an engine or a horse before it and every plane has one slot, bikes and horses have none", () => {
  for (const [model, { ride }] of Object.entries(rides.takes))
    assert.equal(
      slotOf(model) !== null,
      workModel(model) ||
        isBoat(model) ||
        ["car", "truck", "bus", "articulated", "tractor", "carriage", "apron-tug", "apron-belt", "apron-gpu"].includes(
          ride,
        ),
      model,
    );
  for (const { says } of KINDS) assert.ok(slotOf(says), says);
  const makes = mine.flatMap((s) => s.found ?? []);
  assert.equal(new Set(makes).size, makes.length);
  for (const make of makes) assert.ok(make in rides.takes || KINDS.some((k) => k.says === make), make);
});
test("he keeps every one he took, the first time is news, the second is not, and he gets the one he took last", () => {
  const one = gained({}, { model: "sedan", paint: "#ff0000" }),
    two = gained(one.has, { model: "suv", paint: "#000000" });
  assert.deepEqual(
    [one.first, two.first, two.has],
    [
      true,
      true,
      {
        sedan: [
          { model: "sedan", paint: "#ff0000" },
          { model: "suv", paint: "#000000" },
        ],
      },
    ],
  );
  const back = gained(two.has, { model: "sedan", paint: "#FF0000" });
  assert.deepEqual([back.first, back.has.sedan.map((o) => o.model)], [false, ["suv", "sedan"]]);
  assert.deepEqual(gained(two.has, { model: "bike-road", paint: "" }), { has: two.has, first: false });
});
test("a car that a valet keeps is still his after a reload, and is with the valet until he takes it again", () => {
  const car = { model: "sedan", paint: "#ff0000" },
    has = gained(gained({}, { model: "suv", paint: "#000000" }).has, { ...car, kept: "chateau" }).has,
    again = opened(JSON.stringify(has));
  assert.deepEqual(keptAt(again, "chateau"), { ...car, kept: "chateau" });
  assert.equal(keptAt(again, "elgin"), null);
  assert.equal(keptAt(gained(again, car).has, "chateau"), null);
  assert.equal(keptAt(lost(again, car), "chateau"), null);
  assert.equal(gained(again, car).has.sedan.length, 2);
});
test("what he sold is gone, and the others stay", () => {
  const two = gained(gained({}, { model: "sedan", paint: "#ff0000" }).has, { model: "suv", paint: "#000000" }).has,
    one = lost(two, { model: "suv", paint: "#000000" });
  assert.deepEqual(one, { sedan: [{ model: "sedan", paint: "#ff0000" }] });
  assert.deepEqual(lost(one, { model: "sedan", paint: "#FF0000" }), {});
  assert.equal(lost(one, { model: "van", paint: "" }), one);
});
test("what was kept comes back, and what fits no slot any more is left out", () => {
  const has = gained(gained({}, { model: "taxi", paint: "#e0b020" }).has, { model: "fighter", paint: "" }).has;
  assert.deepEqual(opened(JSON.stringify(has)), has);
  assert.deepEqual(
    opened(
      JSON.stringify({ ...has, van: { model: "taxi", paint: "" }, gone: { model: "x", paint: "" }, cab: 3, buggy: [] }),
    ),
    has,
  );
  assert.deepEqual(opened(JSON.stringify({ taxi: { model: "taxi", paint: "#e0b020" } })), {
    taxi: [{ model: "taxi", paint: "#e0b020" }],
  });
  for (const bad of [null, "", "nonsense", "[1]", "3"]) assert.deepEqual(opened(bad), {});
});
test("his rides go with a saved game", () => {
  const all2 = new Map([["garage", "his"]]),
    store = {
      getItem: (k: string) => all2.get(k) ?? null,
      setItem: (k: string, v: string) => {
        all2.set(k, v);
      },
      removeItem: (k: string) => {
        all2.delete(k);
      },
    };
  const was = packed(store, {
    id: "a",
    at: 1,
    place: "",
    picture: "",
    money: "",
    me: { x: 0, y: 0, look: 0, tilt: 0, lift: 0, dream: 0, indoors: null },
  });
  store.setItem("garage", "other");
  unpacked(store, was);
  assert.equal(store.getItem("garage"), "his");
});
test("no page asks for more than twelve of them in one city, and each has a picture", () => {
  for (const style of STYLES)
    for (const { says, slots } of pages)
      if (slots.some((s) => s.found && !s.set))
        assert.ok(slots.filter((s) => known(s, style)).length <= 12, `${says} in ${style}`);
  const here = existsSync(new URL("../../interface/command-wheel/pictures/", import.meta.url));
  for (const s of mine) {
    if (here)
      assert.ok(existsSync(new URL(`../../interface/command-wheel/pictures/${s.id}.webp`, import.meta.url)), s.id);
    assert.match(firstOf(s.id)?.paint ?? "none", /^(#[0-9a-f]{6})?$/, s.id);
  }
});
