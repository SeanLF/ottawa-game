import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { full, listed, records, type Save } from "../../play/saves/rules.ts";
import type { Store } from "./save-handover.ts";
import {
  applyGame,
  CARRIED,
  collect,
  copyGame,
  DAMAGED,
  decodeGame,
  encodeGame,
  fromSource,
  type Game,
  joined,
  LARGE,
  LIMIT,
  NEWER,
  OPENED,
  prepare,
  storedGroups,
  TAG,
  UNREAD,
} from "./save-transfer.ts";
import table from "./stored.json" with { type: "json" };

const shelf = (values: Record<string, string> = {}) => {
  const all = new Map(Object.entries(values));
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
const current: Save = {
  id: "auto",
  game: "character",
  from: null,
  auto: true,
  at: 1,
  place: "Rideau Street",
  picture: "",
  money: "$20",
  me: { x: 30, y: 70, look: 1, tilt: 0, lift: 0, dream: 0, indoors: null },
  kept: { world: '{"month":7,"crime":true}', skills: '{"points":{"walk":12}}' },
};
const game = (keys: Record<string, string> = {}): Game => ({ v: 1, current, keys, pictures: true, lost: false });
const raw = (value: unknown) =>
  TAG + gzipSync(typeof value === "string" ? value : JSON.stringify(value)).toString("base64");

test("the whole game round trips and excludes notes and temporary records", async () => {
  const source = shelf({
    world: '{"month":7,"crime":true}',
    skills: '{"points":{"walk":12}}',
    garage: "{}",
    feats: '{"won":{"sky":5}}',
    favourites: '["night-owl"]',
    controls: "{}",
    saves: JSON.stringify([{ ...current, id: "one" }]),
    "unsent notes": '[{"id":"can-delete"}]',
    "note for later": "secret",
    "sent notes": "secret",
    "last here": "5",
  });
  const input = collect(source, current),
    got = await decodeGame((await encodeGame(input)).text);
  assert.deepEqual(got, input);
  for (const k of ["unsent notes", "note for later", "sent notes", "last here"]) assert.equal(got.keys[k], undefined);
  assert.equal(got.current.me.x, 30);
});
test("damaged, cut short, and newer copies explain what happened", async () => {
  const text = (await encodeGame(game())).text;
  for (const broken of [
    "hello",
    text.slice(0, -10),
    TAG + "%%%%",
    raw("{"),
    raw({ v: 1 }),
    raw({ ...game(), current: { ...current, me: { ...current.me, x: "bad" } } }),
  ])
    await assert.rejects(decodeGame(broken), { message: DAMAGED });
  await assert.rejects(decodeGame(text.replace(TAG, "ottawa2:")), { message: NEWER });
  await assert.rejects(decodeGame(raw({ ...game(), v: 2 })), { message: NEWER });
});
test("the limit is checked before decoding and while expanding a gzip bomb", async () => {
  await assert.rejects(decodeGame(TAG + "A".repeat(LIMIT)), { message: LARGE });
  const bomb = raw("x".repeat(OPENED + 1));
  assert.ok(bomb.length < LIMIT);
  await assert.rejects(decodeGame(bomb), { message: LARGE });
  await assert.rejects(encodeGame(game({ worn: randomBytes(LIMIT).toString("base64") })), { message: LARGE });
});
test("a value that cannot be read stays behind and the rest of the game still comes", async () => {
  const odd = { ...current, id: "odd", at: 1e300 },
    plain = { ...current, id: "one", picture: 'data:image/jpeg;base64,x") url(//elsewhere', place: "x".repeat(5000) };
  const got = await decodeGame(
    raw({
      ...game(),
      current: { ...current, me: { ...current.me, wings: 2 } },
      keys: { feats: "{broken", skills: 7, worn: "coat", saves: JSON.stringify([odd, plain, plain]) },
    }),
  );
  assert.deepEqual(Object.keys(got.keys).sort(), ["branch", "games", "saves", "worn"]);
  const [kept, ...more] = JSON.parse(got.keys.saves);
  assert.equal(more.length, 0);
  assert.equal(kept.picture, "");
  assert.equal(kept.place.length, 200);
  assert.ok(prepare(got, true).omitted.includes(UNREAD));
  assert.equal(collect(shelf({ zombies: '{"old":1}', worn: "coat" }), current).keys.worn, "coat");
});
test("unknown names are ignored at every write boundary, including saved games", async () => {
  const unknown = { ...current, kept: { ...current.kept, "sent notes": "bad", token: "bad" } };
  const got = await decodeGame(
    raw({
      ...game({ world: "{}", token: "bad", "sent notes": "bad", saves: JSON.stringify([unknown]) }),
      current: unknown,
      token: "bad",
    }),
  );
  assert.equal(got.keys.token, undefined);
  assert.equal(got.keys["sent notes"], undefined);
  assert.deepEqual(
    Object.keys((await decodeGame(raw({ ...game(), keys: { token: { arbitrary: true } } }))).keys).sort(),
    ["branch", "games"],
  );
  assert.equal("token" in got.current.kept, false);
  const store = shelf({ token: "untouched", "sent notes": "untouched" });
  applyGame(store, got, current);
  assert.equal(store.getItem("token"), "untouched");
  assert.equal(store.getItem("sent notes"), "untouched");
  assert.ok([...store.all.keys()].every((k) => CARRIED.includes(k) || ["token", "sent notes"].includes(k)));
});
test("twelve pictures are omitted only when they would make the text pass 1 MB", async () => {
  const saves = Array.from({ length: 12 }, (_, n) => ({
    ...current,
    id: `s${n}`,
    picture: `data:image/jpeg;base64,${randomBytes(80000).toString("base64")}`,
  }));
  const small = await encodeGame(game({ saves: JSON.stringify(saves.slice(0, 1)) }));
  assert.equal(small.pictures, true);
  const big = await encodeGame(game({ saves: JSON.stringify(saves) }));
  assert.equal(big.pictures, false);
  const got = await decodeGame(big.text);
  assert.equal(JSON.parse(got.keys.saves).length, 12);
  assert.ok(JSON.parse(got.keys.saves).every((s: Save) => !s.picture));
  assert.ok(big.text.length <= LIMIT);
});
test("joining skills and achievements is idempotent and keeps both computers' further progress", () => {
  assert.deepEqual(JSON.parse(joined("skills", '{"points":{"walk":20,"fly":3}}', '{"points":{"walk":10,"ride":8}}')!), {
    points: { walk: 20, fly: 3, ride: 8 },
  });
  const mine = JSON.stringify({ won: { sky: 10 }, told: ["sky"], had: { steps: { n: 4, sum: 9, kinds: ["a"] } } });
  const theirs = JSON.stringify({ won: { sky: 20, ride: 30 }, had: { steps: { n: 2, sum: 12, kinds: ["b"] } } });
  const merged = joined("feats", mine, theirs)!;
  assert.deepEqual(JSON.parse(merged), {
    won: { sky: 10, ride: 30 },
    told: ["sky"],
    had: { steps: { n: 4, sum: 12, kinds: ["a", "b"] } },
  });
  assert.equal(joined("feats", merged, merged), merged);
  assert.equal(joined("skills", '{"points":{"walk":20}}', undefined), '{"points":{"walk":20}}');
  assert.equal(joined("goose best", "40", "60"), "40");
  assert.deepEqual(
    JSON.parse(joined("zombies", '{"wave":4,"lasts":10,"hits":1}', '{"wave":3,"lasts":100,"hits":5}')!),
    { wave: 4, lasts: 10, hits: 1, run: 0 },
  );
});
test("an import takes the choices, keeps notes, and joins the saves with the game he was in", () => {
  const who = { id: current.game, name: "Alex", begun: 4 };
  const hand = (id: string, at: number, place = "Rideau Street"): Save => ({ ...current, auto: false, id, at, place });
  const local = records({
    games: [who],
    all: [hand("mine", 3), hand("one", 2)],
    branch: { game: who.id, tip: "local", from: null },
  });
  const store = shelf({
    ...local,
    world: '{"month":1}',
    worn: "old coat",
    skills: '{"points":{"walk":50}}',
    ease: '{"size":1.2}',
    "unsent notes": "mine",
  });
  const imported = (one: Save, tip: Save) => ({
    ...game({
      ...records({ games: [who], all: [one], branch: { game: who.id, tip: tip.id, from: null } }),
      world: '{"month":7}',
      skills: '{"points":{"walk":12}}',
    }),
    current: tip,
  });
  applyGame(store, imported(hand("one", 9, "newer"), current), {
    ...current,
    id: "local",
    kept: { world: '{"month":1}' },
  });
  assert.equal(store.getItem("world"), '{"month":7}');
  assert.equal(store.getItem("worn"), null);
  assert.equal(store.getItem("ease"), null);
  assert.equal(store.getItem("unsent notes"), "mine");
  assert.equal(store.getItem("skills"), '{"points":{"walk":50}}');
  const saves = listed(store.getItem("saves"));
  assert.equal(saves.find((s) => s.id === "local")?.kept.world, '{"month":1}');
  assert.deepEqual(saves.map((s) => s.id).sort(), ["auto", "local", "mine", "one"]);
  assert.equal(saves.find((s) => s.id === "one")?.place, "newer");
  applyGame(store, imported(hand("one", 1), { ...current, id: "new-tip" }), { ...current, at: current.at + 5 });
  const twice = listed(store.getItem("saves"));
  assert.deepEqual(twice.map((s) => s.id).sort(), ["auto", "local", "mine", "new-tip", "one"]);
  assert.equal(twice.find((s) => s.id === "one")?.place, "newer");
});
test("an import with a colliding character and save id keeps both and remaps the incoming links", () => {
  const local = { id: current.game, name: "Alex", begun: 4 },
    remote = { ...local, name: "Sam", begun: 5 };
  const node = { ...current, id: "hand", auto: false };
  const branch = { game: local.id, tip: current.id, from: node.id };
  const store = shelf({ ...records({ games: [local], all: [node], branch }), feats: '{"won":{"local":1}}' });
  const copy = {
    ...game({ ...records({ games: [remote], all: [node], branch }), feats: '{"won":{"remote":2}}' }),
    current: { ...current, from: node.id },
  };
  applyGame(store, copy, { ...current, kept: { feats: '{"won":{"local":1}}' } });
  const all = listed(store.getItem("saves")),
    active = JSON.parse(store.getItem("branch")!);
  assert.deepEqual(
    JSON.parse(store.getItem("games")!).map((g: { name: string }) => g.name),
    ["Alex", "Sam"],
  );
  assert.equal(all.length, 4);
  assert.notEqual(active.game, local.id);
  assert.notEqual(active.tip, current.id);
  assert.notEqual(active.from, node.id);
  assert.equal(all.find((s) => s.id === active.tip)?.from, active.from);
  assert.equal(all.find((s) => s.id === active.from)?.game, active.game);
  assert.deepEqual(JSON.parse(store.getItem("feats")!).won, { remote: 2 });
  assert.deepEqual(JSON.parse(all.find((s) => s.id === current.id)!.kept.feats!).won, { local: 1 });
});
test("a full browser rolls back every key instead of applying half a game", () => {
  const store = shelf({ world: '{"month":1}', skills: '{"points":{"walk":50}}' }),
    before = new Map(store.all);
  let once = true;
  const full: Store = {
    ...store,
    setItem: (k, v) => {
      if (k === "saves" && once) {
        once = false;
        throw new Error("full");
      }
      store.setItem(k, v);
    },
  };
  assert.throws(() => applyGame(full, game({ world: '{"month":7}' }), current));
  assert.deepEqual(store.all, before);
});
test("one storage table names each group and every travelling key", () => {
  assert.equal(new Set(table.map((r) => r.key)).size, table.length);
  const groups = storedGroups(shelf({ world: "é" }));
  assert.deepEqual(groups.flatMap((g) => g.keys).sort(), table.map((r) => r.key).sort());
  assert.equal(groups.find((g) => g.id === "game")!.bytes, 12);
});
test("the home copy fits public rules, keeps crime and drops only unavailable choices", async () => {
  const home = fromSource(
    game({
      world: '{"crime":true,"month":12,"ride":"home-only","camera":"eyes"}',
      favourites: '["resonance","night-owl"]',
      skipped: '{"resonance":2,"night-owl":1}',
      station: "live",
      "on air": "boom",
      saves: JSON.stringify([
        { ...current, id: "one", kept: { world: '{"crime":true,"month":3,"ride":"home-only"}' } },
      ]),
    }),
    false,
  );
  const copied = await decodeGame((await encodeGame(home)).text);
  const { game: got, omitted } = prepare(copied, true);
  assert.deepEqual(JSON.parse(got.keys.world), { crime: true, month: 12, camera: "eyes" });
  assert.equal(JSON.parse(JSON.parse(got.keys.saves)[0].kept.world).crime, true);
  assert.deepEqual(JSON.parse(got.keys.favourites), ["night-owl"]);
  assert.deepEqual(JSON.parse(got.keys.skipped), { "night-owl": 1 });
  assert.equal(got.keys.station, "live");
  assert.equal(got.keys["on air"], undefined);
  assert.equal(prepare(fromSource(game({ "on air": "cbc" }), false), true).game.keys["on air"], "cbc");
  assert.ok(omitted.includes("The chosen music station is not available here."));
  assert.ok(omitted.includes("Some favourite songs are not available here."));
  assert.ok(omitted.includes("Some city choices are not available here."));
  assert.equal(
    JSON.parse(prepare(fromSource(game({ world: '{"month":8}' }), false), true).game.keys.world).crime,
    true,
  );
  assert.deepEqual(JSON.parse(prepare(home, false).game.keys.favourites), ["resonance", "night-owl"]);
});
test("clipboard writing starts synchronously with a promise for Safari", async () => {
  const old = globalThis.ClipboardItem;
  let item: Record<string, Promise<Blob>> | undefined,
    wrote = false;
  class Item {
    constructor(value: Record<string, Promise<Blob>>) {
      item = value;
    }
  }
  Object.assign(globalThis, { ClipboardItem: Item });
  try {
    const job = copyGame(game(), () => {}, {
      write: async () => {
        wrote = true;
      },
      writeText: async () => {},
    } as unknown as Clipboard);
    assert.equal(wrote, true);
    assert.ok(item!["text/plain"] instanceof Promise);
    await job;
    assert.ok((await (await item!["text/plain"]).text()).startsWith(TAG));
  } finally {
    Object.assign(globalThis, { ClipboardItem: old });
  }
});

test("an older export gives its current game and every old save the exported achievements", async () => {
  const old = {
    id: "auto",
    at: current.at,
    place: current.place,
    picture: current.picture,
    money: current.money,
    me: current.me,
    kept: current.kept,
  };
  const progress = '{"won":{"sky":5}}';
  const got = await decodeGame(
    raw({
      ...game({ feats: progress, discovered: '["cities"]', saves: JSON.stringify([{ ...old, id: "hand" }, old]) }),
      current: old,
    }),
  );
  const [character] = JSON.parse(got.keys.games);
  assert.equal(got.current.game, character.id);
  assert.equal(JSON.parse(got.keys.branch).tip, got.current.id);
  assert.deepEqual(JSON.parse(got.current.kept.feats!).won, { sky: 5 });
  for (const s of JSON.parse(got.keys.saves)) {
    assert.equal(s.game, character.id);
    assert.deepEqual(JSON.parse(s.kept.feats).won, { sky: 5 });
    assert.equal(s.kept.discovered, '["cities"]');
  }
});

test("an import preserves manual saves above the limit and blocks new manual saves", () => {
  const local = { id: "local", name: "", begun: 4 },
    remote = { id: current.game, name: "", begun: 5 };
  const hand = (game: string, tip: string) =>
    records({
      games: [{ id: game, name: "", begun: game === local.id ? local.begun : remote.begun }],
      branch: { game, tip, from: null },
      all: Array.from({ length: 9 }, (_, at) => ({ ...current, id: `${game}-${at}`, at, game, auto: false })),
    });
  const store = shelf(hand(local.id, "local-tip"));
  applyGame(store, game(hand(remote.id, current.id)), { ...current, game: local.id, id: "local-tip" });
  const all = listed(store.getItem("saves"));
  assert.equal(all.filter((s) => !s.auto).length, 18);
  assert.equal(full(all), true);
});
