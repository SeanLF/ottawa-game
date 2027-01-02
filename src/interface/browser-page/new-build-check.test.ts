import assert from "node:assert/strict";
import { test } from "node:test";
import { aside, assets, buildOf, upToDate } from "./new-build-check.ts";

const page = (build: string) =>
  `<link rel="stylesheet" href="/assets/index-${build}.css"><script type="module" src="/assets/index-${build}.js"></script>`;
const tab = (born: string) => {
  const it = { served: page(born), away: false, reloads: 0, clock: 0 };
  const check = upToDate({
    mine: new Set(assets(page(born))),
    ask: async () => {
      if (it.away) throw new Error("away");
      return it.served;
    },
    reload: () => {
      it.reloads += 1;
    },
    now: () => it.clock,
    settle: 0,
  });
  return { it, check };
};
test("a tab reloads for a new build, also one it missed while the server was away, and never for its own", async () => {
  const { it, check } = tab("a");
  await check();
  it.away = true;
  await check();
  it.away = false;
  it.served = "";
  await check();
  assert.equal(it.reloads, 0);
  it.served = page("b");
  await check();
  assert.equal(it.reloads, 1);
});
test("a reload that got no answer is tried again, with growing pauses, at most once a minute and for as long as it takes", async () => {
  const { it, check } = tab("a"),
    at: number[] = [];
  it.served = page("b");
  for (; it.clock < 300; it.clock += 1) {
    const was = it.reloads;
    await check();
    if (it.reloads > was) at.push(it.clock);
  }
  assert.deepEqual([at, it.reloads], [[0], 1]);
  for (at.length = 0; it.clock < 400000; it.clock += 1000) {
    const was = it.reloads;
    await check();
    if (it.reloads > was) at.push(Math.round(it.clock / 1000));
  }
  assert.deepEqual(at.slice(0, 4), [8, 24, 56, 116]);
  assert.ok(at.length >= 8 && at.slice(4).every((t, k) => t - at[k + 3] === 60), at.join());
});
test("while somebody plays, a new build waits, comes when they ask or are away, and is taken back when it is withdrawn", async () => {
  const it = { served: page("b"), may: false, asked: false, reloads: 0, said: [] as boolean[] },
    check = upToDate({
      mine: new Set(assets(page("a"))),
      ask: async () => it.served,
      may: () => it.may,
      asked: () => it.asked,
      waits: (w) => {
        it.said.push(w);
      },
      reload: () => {
        it.reloads += 1;
      },
      now: () => 0,
      settle: 0,
    });
  await check();
  await check();
  assert.deepEqual([it.said, it.reloads], [[true, true], 0]);
  it.served = page("a");
  await check();
  assert.deepEqual([it.said.at(-1), it.reloads], [false, 0]);
  it.served = page("b");
  it.asked = true;
  await check();
  assert.equal(it.reloads, 1);
  it.asked = false;
  it.may = true;
  it.reloads = 0;
  await upToDate({
    mine: new Set(assets(page("a"))),
    ask: async () => it.served,
    may: () => it.may,
    reload: () => {
      it.reloads += 1;
    },
    settle: 0,
  })();
  assert.equal(it.reloads, 1);
});
test("a window can say which build it runs", () => {
  assert.equal(buildOf(assets(page("D0oFZGVS"))), "D0oFZGVS");
  assert.equal(buildOf(["/src/main.ts"]), "dev");
});
test("a line that stays open does not take one of the six connections to the page's own address", () => {
  const at = (hostname: string) =>
    aside("/news", { protocol: "http:", hostname, port: "8317", origin: `http://${hostname}:8317` });
  assert.deepEqual(
    [at("127.0.0.1"), at("localhost"), at("mac.example")],
    ["http://localhost:8317/news", "http://127.0.0.1:8317/news", "http://mac.example:8317/news"],
  );
});
