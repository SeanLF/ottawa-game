import assert from "node:assert/strict";
import { test } from "node:test";
import type { Control, PadKey } from "../contracts/controls.ts";
import { conflicts, controlSets, pressOf, resolve } from "./bindings.ts";
import raw from "./sets.json" with { type: "json" };

const sets = controlSets.parse(raw);
const on = (controls: Control[], key: string) =>
  controls.filter((c) => [...c.keyboard, ...c.gamepad].some((k) => k === key)).map((c) => c.action);
const press = (action: string, key: string): Control => ({
  action,
  is: "press",
  says: action,
  keyboard: [key],
  gamepad: [],
});

test("two actions on one key in one set is an error that names both and the key", () => {
  assert.throws(
    () => resolve({ base: { controls: [press("fire", "KeyF"), press("flee", "KeyF")] } }, "base"),
    /fire and flee on KeyF/,
  );
});
test("a press and a hold may share a key, a stick shares with nothing", () => {
  assert.deepEqual(conflicts([press("jump", "Space"), { ...press("rise", "Space"), is: "hold" }]), []);
  assert.equal(conflicts([press("fire", "KeyW"), { ...press("walk", "KeyW:+y"), is: "stick" }]).length, 1);
});
test("one key crouches at a tap and goes down when held, and Circle still closes", () => {
  assert.deepEqual(on(resolve(sets, "base"), "KeyC"), ["crouch", "sink"]);
  assert.deepEqual(on(resolve(sets, "base", ["armed"]), "Gamepad_FaceButton_Right"), ["close"]);
});
test("a layer takes its keys from the base and leaves the other keys alone", () => {
  assert.deepEqual(on(resolve(sets, "base"), "Gamepad_DPad_Up"), ["swap"]);
  const map = resolve(sets, "base", ["map"]);
  assert.deepEqual(on(map, "Gamepad_DPad_Up"), ["closer"]);
  assert.deepEqual(on(map, "Gamepad_FaceButton_Bottom"), ["choose"]);
  assert.deepEqual(on(map, "KeyT"), ["swap"]);
});
test("a tap that a hold gives back is a press on the same key, and the touchpad opens the map at once", () => {
  for (const { controls } of Object.values(sets))
    for (const c of controls)
      if (c.taps) {
        const press = controls.find((o) => o.action === c.taps);
        assert.equal(press?.is, "press", c.action);
        assert.ok(
          c.gamepad.some((k) => press?.gamepad.includes(k)),
          c.action,
        );
      }
  assert.deepEqual(on(resolve(sets, "base"), "Gamepad_DPad_Down"), ["photo"]);
  assert.deepEqual(on(resolve(sets, "base"), "Gamepad_RightShoulder"), ["moves"]);
  assert.deepEqual(on(resolve(sets, "base"), "Touchpad"), ["map"]);
  assert.deepEqual(on(resolve(sets, "base"), "Gamepad_Special_Left"), ["map"]);
  assert.deepEqual(on(resolve(sets, "base", ["photo"]), "Gamepad_DPad_Down"), ["wide"]);
  const down = (key: PadKey, ...layers: string[]) => {
    const found = pressOf(resolve(sets, "base", layers), (c) => c.gamepad.includes(key));
    return [found?.does.action, found?.waits];
  };
  assert.deepEqual(
    [down("Gamepad_DPad_Down"), down("Touchpad"), down("Gamepad_DPad_Down", "map"), down("Gamepad_DPad_Down", "photo")],
    [
      ["photo", false],
      ["map", false],
      ["wider", false],
      ["wide", false],
    ],
  );
});
test("B brings the map back only with the map layer on", () => {
  assert.deepEqual(on(resolve(sets, "base"), "KeyB"), []);
  assert.deepEqual(on(resolve(sets, "base", ["map"]), "KeyB"), ["home"]);
});
test("nothing in the street answers while the menu is open, also over the map", () => {
  const menu = resolve(sets, "base", ["map", "sheet"])
    .filter((c) => !c.hidden && c.action !== "first")
    .map((c) => c.action);
  assert.deepEqual(menu, [
    "world",
    "feats",
    "menu",
    "help",
    "close",
    "adjust",
    "leaf",
    "pick",
    "nexttab",
    "lasttab",
    "nextpart",
    "lastpart",
    "guide",
    "tell",
    "link",
  ]);
});
test("riding never opens a note, and what is typed goes out only with the menu button", () => {
  const keys = (layers: string[], action: string) =>
    resolve(sets, "base", layers).find((c) => c.action === action)?.gamepad;
  assert.deepEqual([keys([], "tell"), keys(["sheet"], "tell")], [[], ["Gamepad_FaceButton_Left"]]);
  assert.deepEqual(
    [keys(["tell"], "enter"), keys(["find"], "enter")],
    [["Gamepad_Special_Right"], ["Gamepad_Special_Right"]],
  );
});
test("the player's own key wins over a layer and over the base", () => {
  const own = { view: { keyboard: ["KeyB"] } },
    map = resolve(sets, "base", ["map"], own);
  assert.deepEqual(on(map, "KeyB"), ["view"]);
  assert.deepEqual(on(map, "KeyV"), []);
  assert.deepEqual(on(resolve(sets, "base", [], { view: { keyboard: ["KeyM"] } }), "KeyM"), ["view"]);
});
test("a pad button that steers in a layer is taken from the base", () => {
  const world = resolve(sets, "base", ["world"]),
    up = world.filter((c) => c.gamepad.some((k) => k.startsWith("Gamepad_DPad_Up")));
  assert.deepEqual(
    up.map((c) => c.action),
    ["adjust"],
  );
  assert.deepEqual(on(world, "Gamepad_Left2D"), ["walk"]);
});
test("the look through the walls of a game has its key alone, or the same press changes the city", () => {
  for (const key of ["KeyT", "Gamepad_DPad_Up"])
    assert.deepEqual(on(resolve(sets, "base", ["goose"]), key), ["scan"], key);
});
test("two own keys that collide are an error", () => {
  assert.throws(
    () => resolve(sets, "base", [], { view: { keyboard: ["KeyP"] }, map: { keyboard: ["KeyP"] } }),
    /map and view on KeyP/,
  );
});
test("in the zombie game the triggers aim and fire and no longer lift you", () => {
  const game = resolve(sets, "base", ["zombies"]);
  assert.deepEqual(
    [on(game, "Gamepad_LeftTriggerAxis"), on(game, "Gamepad_RightTriggerAxis"), on(game, "KeyQ"), on(game, "KeyR")],
    [["aim"], ["fire"], ["reload"], ["board"]],
  );
  assert.deepEqual(on(resolve(sets, "base", ["zombies", "map"]), "Gamepad_RightTriggerAxis:+y"), ["zoom"]);
});
test("Square is one held button in the city, so a tap and a long press can differ, and a game loads at the press", () => {
  const square = (layers: string[]) =>
    resolve(sets, "base", layers)
      .filter((c) => c.gamepad.includes("Gamepad_FaceButton_Left"))
      .map((c) => `${c.action} ${c.is}`);
  assert.deepEqual(
    [square([]), square(["armed"]), square(["zombies"]).sort()],
    [["arms hold"], ["arms hold"], ["arms hold", "reload press"]],
  );
  assert.deepEqual(
    [
      on(resolve(sets, "base", ["armed"]), "Gamepad_RightTriggerAxis"),
      on(resolve(sets, "base"), "KeyQ"),
      on(resolve(sets, "base", ["armed"]), "KeyQ"),
    ],
    [["fire"], ["draw"], ["draw"]],
  );
});
test("a room extends the base and keeps the map layer on top", () => {
  const more = controlSets.parse({ ...raw, arena: { extends: "base", controls: [press("fire", "KeyV")] } });
  assert.deepEqual(on(resolve(more, "arena"), "KeyV"), ["fire"]);
  assert.deepEqual(on(resolve(more, "arena"), "KeyM"), ["map"]);
  assert.deepEqual(on(resolve(more, "arena", ["map"]), "KeyB"), ["home"]);
});
test("a set that extends itself or nothing known is an error", () => {
  assert.throws(
    () => resolve({ a: { extends: "b", controls: [] }, b: { extends: "a", controls: [] } }, "a"),
    /extends itself/,
  );
  assert.throws(() => resolve({ a: { extends: "gone", controls: [] } }, "a"), /no control set gone/);
});
test("a set with an unknown pad button does not load", () => {
  assert.equal(
    controlSets.safeParse({ base: { controls: [{ ...press("fire", "KeyF"), gamepad: ["Gamepad_Nope"] }] } }).success,
    false,
  );
});
test("every control the list shows stands under a heading", () => {
  for (const c of sets.base.controls) assert.equal(Boolean(c.part), !c.hidden, c.action);
});
test("in a building with floors the direction buttons change the floor on the map, elsewhere they zoom", () => {
  const inside = resolve(sets, "base", ["map", "levels"]);
  assert.deepEqual(
    [on(inside, "Gamepad_DPad_Up"), on(inside, "Gamepad_DPad_Down"), on(inside, "Gamepad_RightTriggerAxis:+y")],
    [["upper"], ["lower"], ["zoom"]],
  );
  assert.deepEqual(on(resolve(sets, "base", ["map"]), "Gamepad_DPad_Down"), ["wider"]);
});
