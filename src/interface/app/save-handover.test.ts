import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { recipe } from "../../play/character/appearance-recipe.ts";
import { type Bundle, cloakroom, HERE, MOST, pack, read, type Store, unpack } from "./save-handover.ts";
import table from "./stored.json" with { type: "json" };

const me: Bundle["me"] = { x: 10.4, y: 7.8, look: -2.6, tilt: 0.1, lift: 0, dream: 1, indoors: null };
const cupboard = (all: Record<string, string> = {}): Store & { all: Map<string, string> } => {
  const map = new Map(Object.entries(all));
  return {
    all: map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
};
const note = (id: string, text = "a bench here") => ({
  id,
  value: { text },
  jpeg: `data:image/jpeg;base64,${"A".repeat(5000)}`,
});
const move = (from: Store, to: Store, at: number): void => {
  const got = read(pack(from, me) ?? "");
  assert.ok(got);
  assert.deepEqual(got.me, me);
  unpack(to, got);
  to.setItem(HERE, String(at));
};

test("a draft and an unsent note with its picture survive five updates", () => {
  const draft = JSON.stringify({ draft: "half a thou", pin: null, again: false }),
    names = [
      cupboard({
        [HERE]: "1",
        world: '{"month":12}',
        "note for later": draft,
        "unsent notes": JSON.stringify([note("w-1")]),
      }),
      cupboard({ world: '{"month":3}', guide: '["walk"]' }),
    ];
  for (let k = 0; k < 5; k++) move(names[k % 2], names[(k + 1) % 2], k + 2);
  assert.equal(names[1].getItem("note for later"), draft);
  assert.deepEqual(JSON.parse(names[1].getItem("unsent notes") ?? ""), [note("w-1")]);
  assert.equal(names[1].getItem("world"), '{"month":12}');
  assert.equal(names[1].getItem("guide"), null);
});
test("a finished draft does not come back from the other name", () => {
  const a = cupboard({ [HERE]: "1", "note for later": '{"draft":"abc"}' }),
    b = cupboard();
  move(a, b, 2);
  b.removeItem("note for later");
  move(b, a, 3);
  assert.equal(a.getItem("note for later"), null);
});
test("a window that comes later brings its notes and leaves the newer settings alone", () => {
  const old = cupboard({
      [HERE]: "1",
      world: "old",
      "note for later": "their draft",
      "unsent notes": JSON.stringify([note("w-1"), note("w-2")]),
    }),
    newer = cupboard({ [HERE]: "5", world: "new", "unsent notes": JSON.stringify([note("w-2"), note("w-3")]) });
  move(old, newer, 6);
  assert.equal(newer.getItem("world"), "new");
  assert.equal(newer.getItem("note for later"), "their draft");
  assert.deepEqual((JSON.parse(newer.getItem("unsent notes") ?? "") as { id: string }[]).map((n) => n.id).sort(), [
    "w-1",
    "w-2",
    "w-3",
  ]);
});
test("the old name keeps everything it handed over", () => {
  const a = cupboard({ [HERE]: "1", world: "w", "unsent notes": JSON.stringify([note("w-1")]) }),
    before = new Map(a.all);
  move(a, cupboard(), 2);
  assert.deepEqual(a.all, before);
});
test("a hand-over that does not fit the contract is refused", () => {
  const good = JSON.parse(pack(cupboard({ world: "w" }), me) ?? "") as Bundle;
  assert.ok(read(JSON.stringify(good)));
  assert.equal(read(JSON.stringify({ ...good, v: 2 })), null);
  assert.equal(read(JSON.stringify({ ...good, more: 1 })), null);
  assert.equal(read(JSON.stringify({ ...good, kept: { ...good.kept, token: "x" } })), null);
  assert.equal(read("{"), null);
  assert.equal(pack(cupboard(), { ...me, x: Number.NaN }), null);
  assert.equal(pack(cupboard({ "unsent notes": "é".repeat(MOST / 2) }), me), null);
});
test("an id opens the cloakroom once, and only for a minute", () => {
  let clock = 0,
    n = 0;
  const room = cloakroom(
      () => clock,
      () => `id-${n++}`,
    ),
    first = room.give("coat"),
    second = room.give("hat");
  assert.equal(room.take(first), "coat");
  assert.equal(room.take(first), null);
  clock = 59999;
  const third = room.give("scarf");
  clock = 60000;
  assert.equal(room.take(second), null);
  assert.equal(room.take(third), "scarf");
});
test("the cloakroom never holds more than eight", () => {
  let n = 0;
  const room = cloakroom(
      () => 0,
      () => `id-${n++}`,
    ),
    ids = Array.from({ length: 9 }, (_, k) => room.give(`coat ${k}`));
  assert.deepEqual(
    ids.map((id) => room.take(id) !== null),
    [false, true, true, true, true, true, true, true, true],
  );
});
test("money from both names comes together, and a window from before the purse takes none away", () => {
  const line = (id: string, at: number, sum: number) => ({ id, at, sum, says: "x" }),
    of = (...all: object[]) => JSON.stringify({ entries: all }),
    sums = (s: Store) =>
      (JSON.parse(s.getItem("purse") ?? "{}") as { entries: { sum: number }[] }).entries.reduce((n, e) => n + e.sum, 0);
  const a = cupboard({ [HERE]: "1", purse: of(line("p", 1, 70), line("q", 2, 40)) }),
    b = cupboard({ [HERE]: "5", purse: of(line("p", 1, 70), line("r", 3, -30)) });
  move(a, b, 6);
  assert.equal(sums(b), 280);
  move(cupboard({ [HERE]: "9" }), b, 10);
  assert.equal(sums(b), 280);
  const empty = cupboard();
  move(cupboard({ [HERE]: "1" }), empty, 2);
  assert.equal(empty.getItem("purse"), null);
});
test("a window from before the achievements and the best round leaves the ones he has", () => {
  const old = cupboard({ [HERE]: "5", world: "old" }),
    newer = cupboard({ [HERE]: "1", feats: '{"won":{"sky":1}}', zombies: '{"lasts":90,"hits":4}' });
  move(old, newer, 6);
  assert.equal(newer.getItem("feats"), '{"won":{"sky":1}}');
  assert.equal(newer.getItem("zombies"), '{"lasts":90,"hits":4}');
});
test("everything the page stores under its name travels, but for what is younger than the hand-over", () => {
  const root = new URL("../../", import.meta.url),
    stored = new Set<string>();
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
    (f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"),
  )) {
    const code = readFileSync(new URL(file, root), "utf8");
    for (const [, words, name] of code.matchAll(/localStorage\.(?:get|set)Item\((?:"([^"]+)"|(\w+))/g))
      stored.add(
        words ??
          new RegExp(`\\b${name} = "([^"]+)"`).exec(code)?.[1] ??
          (name === "HERE" ? HERE : `${name} in ${file}`),
      );
  }
  assert.deepEqual([...stored].sort(), table.map((r) => r.key).sort());
});
test("somebody saved before there were costumes and ages keeps his face, his own clothes and his age", () => {
  const who = {
      body: "woman",
      face: "Female_Adult_08",
      skin: "own",
      hair: "Female_Adult_08",
      hairColour: "own",
      eyes: "own",
      beard: "own",
      glasses: true,
      top: "Female_Adult_09",
      topColour: "own",
      trousers: "Female_Adult_09",
      trousersColour: "own",
    },
    to = cupboard();
  move(cupboard({ [HERE]: "1", world: JSON.stringify({ who }) }), to, 2);
  assert.deepEqual(recipe.parse((JSON.parse(to.getItem("world") ?? "") as { who: unknown }).who), {
    ...who,
    costume: "none",
    age: "adult",
    cane: false,
    wrapColour: "own",
  });
});
