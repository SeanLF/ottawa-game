import assert from "node:assert/strict";
import { test } from "node:test";
import { type Control, conflicts, controlSets, resolve } from "./resolve.ts";
import raw from "./sets.json" with { type: "json" };

const sets = controlSets.parse(raw);
const on = (controls: Control[], key: string) => controls.filter((c) => [...c.keyboard, ...c.gamepad].some((k) => k === key)).map((c) => c.action);
const press = (action: string, key: string): Control => ({ action, is: "press", says: action, keyboard: [key], gamepad: [] });

test("two actions on one key in one set is an error that names both and the key", () => {
  assert.throws(() => resolve({ base: { controls: [press("fire", "KeyF"), press("flee", "KeyF")] } }, "base"), /fire and flee on KeyF/);
});
test("a press and a hold may share a key, a stick shares with nothing", () => {
  assert.deepEqual(conflicts([press("jump", "Space"), { ...press("rise", "Space"), is: "hold" }]), []);
  assert.equal(conflicts([press("fire", "KeyW"), { ...press("walk", "KeyW:+y"), is: "stick" }]).length, 1);
});
test("a layer takes its keys from the base and leaves the other keys alone", () => {
  assert.deepEqual(on(resolve(sets, "base"), "Gamepad_DPad_Up"), ["swap"]);
  const map = resolve(sets, "base", ["map"]);
  assert.deepEqual(on(map, "Gamepad_DPad_Up"), ["closer"]);
  assert.deepEqual(on(map, "Gamepad_FaceButton_Bottom"), ["choose"]);
  assert.deepEqual(on(map, "KeyT"), ["swap"]);
});
test("B brings the map back only with the map layer on", () => {
  assert.deepEqual(on(resolve(sets, "base"), "KeyB"), []);
  assert.deepEqual(on(resolve(sets, "base", ["map"]), "KeyB"), ["home"]);
});
test("the sheet leaves only its own actions, also over the map", () => {
  assert.deepEqual(resolve(sets, "base", ["map", "sheet"]).map((c) => c.action), ["help", "close", "world", "guide", "tell", "link", "feats"]);
});
test("riding never opens a note, and what is typed goes out only with the menu button", () => {
  const keys = (layers: string[], action: string) => resolve(sets, "base", layers).find((c) => c.action === action)?.gamepad;
  assert.deepEqual([keys([], "tell"), keys(["sheet"], "tell")], [[], ["Gamepad_RightShoulder"]]);
  assert.deepEqual([keys(["tell"], "enter"), keys(["find"], "enter")], [["Gamepad_Special_Right"], ["Gamepad_Special_Right"]]);
});
test("the player's own key wins over a layer and over the base", () => {
  const own = { swap: { keyboard: ["KeyB"] } }, map = resolve(sets, "base", ["map"], own);
  assert.deepEqual(on(map, "KeyB"), ["swap"]);
  assert.deepEqual(on(map, "KeyT"), []);
  assert.deepEqual(on(resolve(sets, "base", [], { swap: { keyboard: ["KeyM"] } }), "KeyM"), ["swap"]);
});
test("a pad button that steers in a layer is taken from the base", () => {
  const world = resolve(sets, "base", ["world"]), up = world.filter((c) => c.gamepad.some((k) => k.startsWith("Gamepad_DPad_Up")));
  assert.deepEqual(up.map((c) => c.action), ["adjust"]);
  assert.deepEqual(on(world, "Gamepad_Left2D"), ["walk"]);
});
test("two own keys that collide are an error", () => {
  assert.throws(() => resolve(sets, "base", [], { swap: { keyboard: ["KeyP"] }, map: { keyboard: ["KeyP"] } }), /swap and map on KeyP/);
});
test("in the zombie game the triggers aim and fire and no longer lift you", () => {
  const game = resolve(sets, "base", ["zombies"]);
  assert.deepEqual([on(game, "Gamepad_LeftTriggerAxis"), on(game, "Gamepad_RightTriggerAxis"), on(game, "KeyQ"), on(game, "KeyR")], [["aim"], ["fire"], ["reload"], ["board"]]);
  assert.deepEqual(on(resolve(sets, "base", ["zombies", "map"]), "Gamepad_RightTriggerAxis:+y"), ["zoom"]);
});
test("with a gun in his hand Square loads it when pressed and takes a ride when held, without one it takes the ride at once", () => {
  const square = (layers: string[]) => resolve(sets, "base", layers).filter((c) => c.gamepad.includes("Gamepad_FaceButton_Left")).map((c) => `${c.action} ${c.is}`);
  assert.deepEqual(square([]), ["take press"]);
  for (const layer of ["armed", "zombies"]) assert.deepEqual(square([layer]).sort(), ["reload press", "seize hold"], layer);
  assert.deepEqual([on(resolve(sets, "base", ["armed"]), "Gamepad_RightTriggerAxis"), on(resolve(sets, "base"), "KeyQ"), on(resolve(sets, "base", ["armed"]), "KeyQ")], [["fire"], ["draw"], ["draw"]]);
});
test("a room extends the base and keeps the map layer on top", () => {
  const more = controlSets.parse({ ...raw, arena: { extends: "base", controls: [press("fire", "KeyT")] } });
  assert.deepEqual(on(resolve(more, "arena"), "KeyT"), ["fire"]);
  assert.deepEqual(on(resolve(more, "arena"), "KeyM"), ["map"]);
  assert.deepEqual(on(resolve(more, "arena", ["map"]), "KeyB"), ["home"]);
});
test("a set that extends itself or nothing known is an error", () => {
  assert.throws(() => resolve({ a: { extends: "b", controls: [] }, b: { extends: "a", controls: [] } }, "a"), /extends itself/);
  assert.throws(() => resolve({ a: { extends: "gone", controls: [] } }, "a"), /no control set gone/);
});
test("a set with an unknown pad button does not load", () => {
  assert.equal(controlSets.safeParse({ base: { controls: [{ ...press("fire", "KeyF"), gamepad: ["Gamepad_Nope"] }] } }).success, false);
});
