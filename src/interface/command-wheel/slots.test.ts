import assert from "node:assert/strict";
import { test } from "node:test";
import { LISTED } from "../../base/city-styles/city.ts";
import { STYLES } from "../../base/contracts/city.ts";
import sets from "../../base/controls/sets.json" with { type: "json" };
import { latch, loose } from "../../base/controls/toggle-or-hold.ts";
import { gameOf } from "../../base/core/world-state-schema.ts";
import flyers from "../../play/flying/flyers.json" with { type: "json" };
import { mayUse, roundHand } from "../../play/games/game-table.ts";
import games from "../../play/games/games.json" with { type: "json" };
import rides from "../../play/player/rides.json" with { type: "json" };
import { isDrawn } from "../hud/icon-svg.ts";
import {
  aimed,
  all,
  armOf,
  assigned,
  inUse,
  isOn,
  known,
  type Press,
  pages,
  pressed,
  quicks,
  remembered,
  slow,
  standard,
  standIn,
} from "./slots.ts";

test("every ride, every flyer and every game is on the wheel, with a picture and a name", () => {
  for (const [id, row] of Object.entries(rides)) assert.equal(all.has(id), !("found" in row), id);
  for (const id of Object.keys(games)) assert.ok(all.has(id), id);
  for (const id of Object.keys(flyers)) assert.deepEqual(all.get(id)?.set, { fly: id });
  for (const s of all.values()) {
    assert.ok(isDrawn(s.symbol), s.symbol);
    assert.notEqual(s.says, "");
  }
  const known = Object.values(sets).flatMap((s) => s.controls.map((c) => c.action));
  for (const { run } of all.values()) assert.ok(run === undefined || known.includes(run), run);
  for (const id of standard) assert.ok(all.has(id), id);
});
test("a push up is the first slot, right the one a quarter on, and a small push is none", () => {
  assert.deepEqual(
    [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [0.2, 0.2],
    ].map((p) => aimed(p as [number, number], 12)),
    [0, 3, 6, 9, null],
  );
  for (const { slots } of pages)
    for (let n = 0; n < slots.length; n += 1) {
      const a = (n / slots.length) * 2 * Math.PI;
      assert.equal(aimed([Math.sin(a), Math.cos(a)], slots.length), n);
    }
});
const play = (steps: [down: boolean, t: number][]) => {
  let now: Press = { since: null, open: false };
  return steps.map(([down, t]) => {
    const [next, did] = pressed(now, down, t);
    now = next;
    return did;
  });
};
test("let go at once is a tap, held on opens the wheel and letting go takes", () => {
  assert.deepEqual(
    play([
      [true, 0],
      [true, 0.1],
      [false, 0.15],
      [false, 0.2],
    ]),
    [null, null, "tap", null],
  );
  assert.deepEqual(
    play([
      [true, 0],
      [true, 0.2],
      [true, 1],
      [false, 1.1],
    ]),
    [null, "open", null, "take"],
  );
  assert.deepEqual(pressed({ since: Infinity, open: false }, false, 3)[1], null);
});
test("a number given to something else leaves nothing lost and nothing twice", () => {
  const now = assigned(standard, 0, "horse");
  assert.equal(now[0], "horse");
  assert.deepEqual([...now].sort(), [...standard].sort());
  assert.equal(new Set(assigned(standard, 2, "cargo")).size, 8);
  assert.deepEqual(quicks(["cargo", "gone", 3]), [...standard]);
  assert.deepEqual(quicks(["cargo", "gone"]).slice(0, 2), ["cargo", standard[1]]);
});
test("a tap puts away what is in the hand first, then the ride", () => {
  const now = { ride: "bike", game: "none", camera: "eyes", style: "today" } as const;
  assert.deepEqual(
    [inUse(now, "pistol")?.id, inUse(now, "empty")?.id, inUse({ ...now, ride: "walk" }, "empty")],
    ["pistol", "bike", null],
  );
});
const run = (steps: [down: boolean, moving: boolean, t: number][]) => {
  let now = loose;
  return steps.map(([down, moving, t]) => (now = latch(now, down, moving, t)).on);
};
test("one tap keeps him running until he stops, a second tap ends it, and holding still works", () => {
  assert.deepEqual(
    run([
      [true, true, 0],
      [false, true, 0.1],
      [false, true, 5],
      [false, false, 5.1],
      [false, false, 5.6],
    ]),
    [true, true, true, true, false],
  );
  assert.deepEqual(
    run([
      [true, true, 0],
      [false, true, 0.1],
      [true, true, 2],
      [false, true, 2.1],
    ]),
    [true, true, true, false],
  );
  assert.deepEqual(
    run([
      [true, true, 0],
      [true, true, 2],
      [false, true, 2.1],
    ]),
    [true, true, false],
  );
});
test("every city of the game is on the wheel, each once", () => {
  assert.deepEqual([...all.values()].flatMap((s) => s.set?.style ?? []).sort(), [...LISTED].sort());
});
test("on the ground no flyer is in use, and in the air walking is not", () => {
  const plane = all.get("plane")!,
    walk = all.get("walk")!,
    now = { game: "none", camera: "eyes", style: "today" } as const;
  assert.deepEqual(
    [
      isOn(plane, { ...now, ride: "walk", fly: null }, "empty"),
      isOn(walk, { ...now, ride: "walk", fly: null }, "empty"),
    ],
    [false, true],
  );
  assert.deepEqual(
    [
      isOn(plane, { ...now, ride: null, fly: "plane" }, "empty"),
      isOn(walk, { ...now, ride: null, fly: "plane" }, "empty"),
    ],
    [true, false],
  );
});
test("a slot changes what it says and nothing else", () => {
  assert.deepEqual(
    [all.get("camera")?.set, all.get("bike")?.set, all.get("zombies")?.set],
    [{ camera: "photo" }, { ride: "bike" }, { game: "zombies" }],
  );
});
test("a city shows only what it has, and every page keeps something to choose there", () => {
  const has = (id: string, style: (typeof STYLES)[number]) => known(all.get(id)!, style);
  assert.deepEqual(
    [has("motorcycle", "old"), has("motorcycle", "today"), has("bike", "old"), has("fast", "old"), has("horse", "old")],
    [false, true, true, false, true],
  );
  for (const style of STYLES)
    for (const { says, slots } of pages.filter((p) => !p.slots.every((s) => s.found && !s.set)))
      assert.ok(slots.filter((s) => known(s, style)).length >= 2, `${says} in ${style}`);
});
test("what stands in for another is known where that one is not, and takes the place of nothing it stands beside", () => {
  for (const s of all.values())
    if (s.instead) {
      const other = all.get(s.instead);
      assert.ok(other, s.id);
      for (const style of STYLES) assert.ok(!(known(s, style) && known(other, style)), `${s.id} in ${style}`);
    }
  const pistol = all.get("pistol")!;
  assert.equal(
    standIn(pistol, () => true),
    pistol,
  );
  assert.deepEqual(
    [
      standIn(all.get("plane")!, (s) => known(s, "old"))?.id,
      standIn(all.get("balloon")!, (s) => known(s, "today"))?.id,
    ],
    ["balloon", "plane"],
  );
  assert.deepEqual(
    [
      armOf("pistol", "old"),
      armOf("revolver", "old"),
      armOf("revolver", "today"),
      armOf("pike", "today"),
      armOf("bat", "old"),
    ],
    ["revolver", "revolver", "pistol", "bat", "bat"],
  );
  assert.deepEqual(
    [
      armOf("pistol", "solarpunk"),
      armOf("shotgun", "solarpunk"),
      armOf("rifle", "solarpunk"),
      armOf("axe", "solarpunk"),
      armOf("sling", "today"),
      armOf("sling", "cyberpunk"),
      armOf("fast", "cyberpunk"),
      armOf("spade", "cyberpunk"),
      armOf("glow", "old"),
    ],
    ["sling", "seeder", "sling", "spade", "pistol", "edge", "pulse", "bat", "sword"],
  );
});
test("Solarpunk has no guns, except while the zombies are loose, and then no axe or revolver of another time comes with them", () => {
  const guns = (game: "none" | "zombies") => pages[0].slots.filter((s) => known(s, "solarpunk", game)).map((s) => s.id);
  assert.deepEqual(guns("none"), ["hands", "sling", "seeder", "spade", "sword", "lance", "marker", "fingergun"]);
  assert.deepEqual(guns("zombies"), [
    "hands",
    "pistol",
    "sling",
    "sawn",
    "shotgun",
    "seeder",
    "fast",
    "rifle",
    "spade",
    "sword",
    "lance",
    "marker",
    "fingergun",
  ]);
});
test("finger guns are the last thing on the first page in every city and every game", () => {
  for (const style of STYLES)
    for (const game of ["none", "zombies", "paintball"] as const)
      assert.equal(pages[0].slots.filter((s) => known(s, style, game)).at(-1)?.id, "fingergun", `${style} ${game}`);
});
test("a game offers no hands, all hands, or the hands it lists", () => {
  assert.deepEqual(
    [
      mayUse("none", "empty"),
      mayUse("none", "pistol"),
      mayUse("all", "pistol"),
      mayUse(gameOf("paintball").hands, "marker"),
      mayUse(gameOf("paintball").hands, "pistol"),
    ],
    [true, false, true, true, false],
  );
});
test("paintball offers empty hands, the marker and finger guns, and nothing else", () => {
  const offered = pages[0].slots.filter((s) => s.hand && mayUse(gameOf("paintball").hands, s.hand)).map((s) => s.id);
  assert.deepEqual(offered, ["hands", "marker", "fingergun"]);
});
test("the marker is on the wheel in the free game today and not in the old city", () => {
  const marker = all.get("marker");
  assert.ok(marker);
  assert.ok(known(marker, "today", "none"));
  assert.ok(known(marker, "today", "paintball"));
  assert.ok(!known(marker, "old", "none"));
  assert.equal(mayUse(gameOf("none").hands, marker.hand ?? "empty"), true);
});
test("a round swaps a hand the game does not offer once and gives it back at the end", () => {
  const hands = gameOf("paintball").hands,
    start = roundHand(hands, "pistol");
  assert.deepEqual(start, { hand: "marker", kept: "pistol" });
  assert.deepEqual(roundHand(hands, "empty", start.kept), { hand: "empty", kept: "pistol" });
  assert.deepEqual(roundHand(null, "empty", start.kept), { hand: "pistol", kept: null });
  assert.deepEqual(roundHand(hands, "fingergun"), { hand: "fingergun", kept: "fingergun" });
  assert.deepEqual(roundHand("none", "marker"), { hand: "empty", kept: "marker" });
  assert.deepEqual(roundHand("all", "marker"), { hand: "marker", kept: "marker" });
});
test("a slow tap still puts the sword away, while a long look at the wheel and a choice do not", () => {
  assert.deepEqual(
    [slow(10, 10.2, null), slow(10, 10.4, null), slow(10, 11, null), slow(10, 10.3, 2)],
    [true, true, false, false],
  );
});
test("the inventory holds what he carries, rides and does, not games, tools or cities", () => {
  assert.deepEqual(
    pages.filter(({ carried }) => !carried).map(({ says }) => says),
    ["Games", "Things", "Cities"],
  );
});
test("vehicles are grouped by what they are, and each stands in one group", () => {
  const groups = pages.filter(({ slots }) => slots.some((s) => s.found && !s.set)),
    ids = groups.flatMap(({ slots }) => slots.map(({ id }) => id));
  assert.deepEqual(
    groups.map(({ says }) => says),
    ["Cars", "Trucks and buses", "Airport", "Carriages", "Boats"],
  );
  assert.equal(new Set(ids).size, ids.length);
});

test("aiming with empty hands keeps them empty, and the quick key only brings back a weapon chosen before", () => {
  assert.deepEqual([armOf("empty", "today"), armOf("empty", "old", "none", "child")], ["empty", "empty"]);
  const bat = all.get("bat")!;
  assert.deepEqual([remembered(null, () => true), remembered(bat, () => true)], [null, bat]);
});
