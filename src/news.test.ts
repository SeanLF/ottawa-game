import assert from "node:assert/strict";
import { test } from "node:test";
import { aside, assets, upToDate } from "./news.ts";

const page = (build: string) => `<link rel="stylesheet" href="/assets/index-${build}.css"><script type="module" src="/assets/index-${build}.js"></script>`;
const tab = (born: string) => {
  const it = { served: page(born), away: false, reloads: 0, clock: 0 };
  const check = upToDate({ mine: new Set(assets(page(born))), ask: async () => { if (it.away) throw new Error("away"); return it.served; }, reload: () => { it.reloads += 1; }, now: () => it.clock, settle: 0 });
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
test("a reload that got no answer is tried again, but not while the first may still arrive", async () => {
  const { it, check } = tab("a");
  it.served = page("b");
  await check();
  it.clock = 5000;
  await check();
  assert.equal(it.reloads, 1);
  it.clock = 20000;
  await check();
  assert.equal(it.reloads, 2);
});
test("a line that stays open does not take one of the six connections to the page's own address", () => {
  const at = (hostname: string) => aside("/news", { protocol: "http:", hostname, port: "8317", origin: `http://${hostname}:8317` });
  assert.deepEqual([at("127.0.0.1"), at("localhost"), at("mac.example")], ["http://localhost:8317/news", "http://127.0.0.1:8317/news", "http://mac.example:8317/news"]);
});
