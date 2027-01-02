import assert from "node:assert/strict";
import { test } from "node:test";
import { restored } from "../../base/core/world-state-schema.ts";
import { ready, settled } from "../character/appearance-recipe.ts";
import {
  AUTO,
  added,
  begun,
  branched,
  full,
  limited,
  listed,
  MOST,
  memorial,
  migrated,
  packed,
  records,
  root,
  type Save,
  unpacked,
} from "./rules.ts";
import { character, commit, fitted } from "./save-storage.ts";

const cupboard = (has: Record<string, string>) => {
  const all = new Map(Object.entries(has));
  return {
    all,
    getItem: (k: string) => all.get(k) ?? null,
    setItem: (k: string, v: string) => {
      all.set(k, v);
    },
    removeItem: (k: string) => {
      all.delete(k);
    },
  };
};
const me = { x: 1, y: 2, look: 0, tilt: 0, lift: 0, dream: 0, indoors: null },
  more = (id: string, at = 1): Omit<Save, "kept"> => ({
    id,
    game: "g",
    from: null,
    auto: id === AUTO,
    at,
    place: "Rideau Street",
    picture: "",
    money: "$20",
    me,
  });

test("a loaded game brings back the snapshot and keeps device comfort", () => {
  const store = cupboard({ purse: "rich", skills: "some", feats: "one", ease: "large" }),
    was = packed(store, more("a"));
  for (const [k, v] of [
    ["purse", "poor"],
    ["worn", "red coat"],
    ["feats", "two"],
  ])
    store.setItem(k, v);
  unpacked(store, was);
  assert.deepEqual(Object.fromEntries(store.all), { purse: "rich", skills: "some", feats: "one", ease: "large" });
});
test("a new game starts fresh and leaves the still controller and who he is", () => {
  const store = cupboard({
    purse: "rich",
    worn: "coat",
    skills: "some",
    garage: "a taxi",
    feats: "one",
    world: JSON.stringify({ vibration: false, ride: "horse", who: "Female_Adult_08" }),
  });
  begun(store);
  assert.deepEqual(Object.fromEntries(store.all), {
    world: '{"vibration":false,"who":"Female_Adult_08"}',
    feats: '{"met":[]}',
  });
  const made = settled({ ...ready("Male_Adult_08"), skin: "7", top: "Male_Adult_20", topColour: "green" });
  store.setItem("world", JSON.stringify({ ride: "horse", who: made }));
  begun(store);
  assert.deepEqual(restored(JSON.parse(store.getItem("world") ?? ""), {}).who, made);
});
test("a full shelf throws no game away, but still keeps the automatic one", () => {
  let all: readonly Save[] = [];
  for (let k = 0; k < MOST + 3; k += 1) if (!full(all)) all = added(all, { ...more(`s${k}`, k), kept: {} });
  assert.ok(full(all) && all.some((s) => s.id === "s0"));
  all = added(added(all, { ...more(AUTO, 50), kept: {} }), { ...more(AUTO, 60), kept: {} });
  assert.deepEqual(
    all.filter((s) => s.id === AUTO).map((s) => s.at),
    [60],
  );
});
test("one broken save does not take the others with it", () => {
  assert.deepEqual(
    listed(JSON.stringify([{ id: "x" }, { ...more("a"), kept: {} }])).map((s) => s.id),
    ["a"],
  );
  assert.deepEqual(listed("nonsense"), []);
});

test("the old shelf and present progress become one character exactly once", () => {
  const legacy = (id: string, at: number) => ({
    ...more(id, at),
    game: undefined,
    from: undefined,
    auto: undefined,
    kept: {},
  });
  const old = [legacy("a", 1), legacy(AUTO, 2)],
    store = cupboard({ saves: JSON.stringify(old), feats: '{"won":{"sky":5}}', discovered: '["cities"]' });
  const was = new Map(store.all),
    next = migrated(store, { id: "g", name: "Jo", begun: 3 }, "tip");
  assert.deepEqual(next.branch, { game: "g", tip: AUTO, from: null });
  assert.equal(next.all.length, 2);
  assert.deepEqual(store.all, was);
  assert.deepEqual(
    next.all.map(({ game, from, auto }) => ({ game, from, auto })),
    [
      { game: "g", from: null, auto: true },
      { game: "g", from: null, auto: false },
    ],
  );
  const older = next.all.find((s) => s.id === "a")!;
  store.removeItem("feats");
  store.removeItem("discovered");
  unpacked(store, older);
  assert.equal(store.getItem("feats"), '{"won":{"sky":5}}');
  assert.equal(store.getItem("discovered"), '["cities"]');
  for (const [key, value] of Object.entries(records(next))) store.setItem(key, value);
  assert.deepEqual(migrated(store, { id: "other", name: "", begun: 99 }, "other-tip"), next);
});

test("manual saves fork, tips resume, and characters keep separate tips", () => {
  const a = { ...more("a"), game: "g", from: null, auto: false, kept: {} };
  const first = branched(a, "first"),
    second = branched(a, "second");
  const tip = (id: string, at: number, game = "g") => ({ ...a, id, at, game, from: "a", auto: true });
  assert.deepEqual(first, { game: "g", tip: "first", from: "a" });
  assert.equal(second.tip, "second");
  assert.deepEqual(branched(tip(first.tip, 2), "unused"), first);
  let all = added([a], tip(first.tip, 2));
  all = added(all, tip(second.tip, 3));
  all = added(all, tip("third", 4, "other"));
  all = added(all, tip(second.tip, 5));
  assert.deepEqual(
    all.map((s) => [s.id, s.at]),
    [
      ["second", 5],
      ["third", 4],
      ["first", 2],
      ["a", 1],
    ],
  );
});

test("tip limits evict the oldest inactive tips and retain one picture per character", () => {
  const tip = (n: number, game: string) => ({
    ...more(`tip${n}`, n),
    game,
    from: null,
    auto: true,
    kept: {},
    picture: "picture",
  });
  const all = limited(
    [tip(1, "g"), tip(2, "g"), tip(3, "g"), tip(4, "g"), ...Array.from({ length: 7 }, (_, n) => tip(n + 5, `g${n}`))],
    "tip1",
  );
  assert.deepEqual(
    all.map((s) => s.at),
    [11, 10, 9, 8, 7, 6, 5, 1],
  );
  assert.equal(all.at(-1)?.picture, "picture");
  assert.deepEqual(
    limited([tip(1, "g"), tip(2, "g"), tip(3, "g"), tip(4, "g")], "tip1").map((s) => [s.at, s.picture]),
    [
      [4, "picture"],
      [3, ""],
      [1, ""],
    ],
  );
});

test("death shelves the moment before trouble on its own tip", () => {
  const before = { ...more("tip"), game: "g", from: "a", auto: true, kept: { feats: "one" }, picture: "before" };
  const other = { ...before, id: "other", game: "other" };
  const all = memorial([other, { ...before, kept: { feats: "after" } }], before);
  assert.equal(all.find((s) => s.id === "tip")?.kept.feats, "one");
  assert.equal(
    all.find((s) => s.id === "other"),
    other,
  );
});

test("New game+ keeps only the named progress and the usual fresh-game choices", () => {
  const store = cupboard({
    world: '{"vibration":false,"ride":"horse"}',
    worn: "coat",
    skills: "some",
    feats: "one",
    discovered: "two",
    purse: "rich",
    garage: "taxi",
    life: "old",
    favourites: "mine",
  });
  begun(store, true);
  assert.deepEqual(Object.fromEntries(store.all), {
    world: '{"vibration":false}',
    worn: "coat",
    skills: "some",
    feats: "one",
    discovered: "two",
    favourites: "mine",
  });
  assert.deepEqual(root("new", "new-tip"), { game: "new", tip: "new-tip", from: null });
});

test("migration rolls back failed writes and can fit by losing an automatic picture", () => {
  const tip = { ...more(AUTO), game: undefined, from: undefined, auto: undefined, picture: "old picture", kept: {} };
  const store = cupboard({ saves: JSON.stringify([tip, { ...tip, id: "manual" }]), feats: '{"won":{"sky":5}}' });
  const was = new Map(store.all),
    next = migrated(store, { id: "g", name: "Jo", begun: 3 }, "tip");
  const write = (target: typeof store) => (shelf: typeof next) =>
    commit(target, new Map(Object.entries(records(shelf))));
  const noRoom = {
    ...store,
    setItem: (k: string, v: string) => {
      if (k === "games") throw new Error("full");
      store.setItem(k, v);
    },
  };
  assert.throws(() => fitted(next, write(noRoom)), /full/);
  assert.deepEqual(store.all, was);
  const smaller = {
    ...store,
    setItem: (k: string, v: string) => {
      if (
        k === "saves" &&
        v.length > records({ ...next, all: next.all.map((s) => (s.auto ? { ...s, picture: "" } : s)) }).saves.length
      )
        throw new Error("full");
      store.setItem(k, v);
    },
  };
  const got = fitted(next, write(smaller));
  assert.deepEqual(
    got.all.map(({ id, picture }) => [id, picture]),
    [
      [AUTO, ""],
      ["manual", "old picture"],
    ],
  );
  assert.equal(store.getItem("feats"), was.get("feats"));
});

test("a second character gets a name that nobody has yet", () => {
  const all = [character()];
  for (let k = 0; k < 7; k += 1) all.push(character(all));
  assert.equal(new Set(all.map((c) => c.name)).size, 8);
  assert.ok(character(all).name);
});
