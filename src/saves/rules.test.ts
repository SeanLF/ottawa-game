import assert from "node:assert/strict";
import { test } from "node:test";
import { restored } from "../state.ts";
import { ready, settled } from "../you/recipe.ts";
import { added, AUTO, begun, full, listed, MOST, packed, type Save, unpacked } from "./rules.ts";

const cupboard = (has: Record<string, string>) => { const all = new Map(Object.entries(has)); return { all, getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => { all.set(k, v); }, removeItem: (k: string) => { all.delete(k); } }; };
const me = { x: 1, y: 2, look: 0, tilt: 0, lift: 0, dream: 0, indoors: null }, more = (id: string, at = 1): Omit<Save, "kept"> => ({ id, at, place: "Rideau Street", picture: "", money: "$20", me });

test("a loaded game brings its money and clothes back, and his achievements stay", () => {
  const store = cupboard({ purse: "rich", skills: "some", feats: "one", ease: "large" }), was = packed(store, more("a"));
  for (const [k, v] of [["purse", "poor"], ["worn", "red coat"], ["feats", "two"]]) store.setItem(k, v);
  unpacked(store, was);
  assert.deepEqual(Object.fromEntries(store.all), { purse: "rich", skills: "some", feats: "two", ease: "large" });
});
test("a new game takes money, clothes and skills, and leaves achievements, the still controller and who he is", () => {
  const store = cupboard({ purse: "rich", worn: "coat", skills: "some", garage: "a taxi", feats: "one", world: JSON.stringify({ vibration: false, ride: "horse", who: "Female_Adult_08" }) });
  begun(store);
  assert.deepEqual(Object.fromEntries(store.all), { feats: "one", world: "{\"vibration\":false,\"who\":\"Female_Adult_08\"}" });
  const made = settled({ ...ready("Male_Adult_08"), skin: "7", top: "Male_Adult_20", topColour: "green" });
  store.setItem("world", JSON.stringify({ ride: "horse", who: made }));
  begun(store);
  assert.deepEqual(restored(JSON.parse(store.getItem("world") ?? ""), {}).who, made);
});
test("a full shelf throws no game away, but still keeps the automatic one", () => {
  let all: readonly Save[] = [];
  for (let k = 0; k < MOST + 3; k += 1) all = added(all, { ...more(`s${k}`, k), kept: {} });
  assert.ok(full(all) && all.some((s) => s.id === "s0"));
  all = added(added(all, { ...more(AUTO, 50), kept: {} }), { ...more(AUTO, 60), kept: {} });
  assert.deepEqual(all.filter((s) => s.id === AUTO).map((s) => s.at), [60]);
});
test("one broken save does not take the others with it", () => {
  assert.deepEqual(listed(JSON.stringify([{ id: "x" }, { ...more("a"), kept: {} }])).map((s) => s.id), ["a"]);
  assert.deepEqual(listed("nonsense"), []);
});
