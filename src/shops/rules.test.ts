import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { balance, type Book, fined, goodsOf, may, opened, table as purse } from "../purse/rules.ts";
import rides from "../taking/rides.json" with { type: "json" };
import { armourOf, bars, buys, lasts, nextOf, receipt, sells, sold, suited, suitOf, table, tradeOf, used, wareOf, wares, type Ware } from "./rules.ts";

const jobs = purse.pays.map((p) => p.sum * p.job), least = Math.min(...jobs);
const get = (id: string): Ware => { const w = wareOf(id); assert.ok(w, id); return w; };
const after = (...lines: ReturnType<typeof buys>[]): Book => [...opened(null), ...lines.map((l, k) => ({ id: `${k}`, at: k + 1, ...l }))];

test("one job pays for something in every shop", () => {
  for (const t of table.trades) assert.ok(Math.min(...sold(t).map((w) => w.price)) <= least, t.id);
});
test("from the lowest he can fall, one job brings him back to zero and one more pays for something in every shop", () => {
  const low = purse.floor;
  assert.equal(low + fined(low, 250000).sum, low);
  for (const job of jobs) { assert.ok(low + job >= 0); for (const t of table.trades) assert.ok(sold(t).some((w) => bars(w, low + job * 2, {}) === null), t.id); }
});
test("nothing asks for a number of the same thing, for upkeep or for a repair", () => {
  const known = new Set(["hearts", "mends", "rounds", "armour", "wears", "ride", "sobers"]);
  for (const w of wares) {
    assert.deepEqual(Object.keys(w).sort(), ["about", "gives", "id", "price", "says", "symbol"]);
    assert.ok(Object.keys(w.gives).every((g) => known.has(g)), w.id);
    assert.deepEqual(buys(w).goods, w.gives.sobers ? undefined : { [w.id]: 1 });
    if (lasts(w)) for (const what of ["hearts", "mends", "rounds"] as const) assert.equal(nextOf(what, { [w.id]: 1 }), null);
  }
});
test("every ware is sold somewhere, has its symbol, and a car is one that the streets know", () => {
  for (const w of wares) {
    assert.ok(table.trades.some((t) => t.wares.includes(w.id)), w.id);
    assert.ok(existsSync(new URL(`../chrome/symbols/${w.symbol}.png`, import.meta.url)), w.symbol);
    if (w.gives.ride) assert.ok(w.gives.ride.model in rides.takes, w.id);
  }
  for (const t of table.trades) for (const id of t.wares) assert.ok(wareOf(id), id);
});
test("a kind of shop has one trade, and a bank has none", () => {
  const kinds = table.trades.flatMap((t) => t.kinds);
  assert.equal(new Set(kinds).size, kinds.length);
  assert.equal(tradeOf("bank"), null);
  assert.equal(tradeOf("shoes"), null);
});
test("he cannot buy what he cannot pay, nor sell what he does not have, nor own a coat twice", () => {
  const book = after(buys(get("parka")));
  assert.equal(balance(book), purse.starts - get("parka").price);
  assert.equal(may(book, buys(get("wool"))), false);
  assert.equal(may(book, sells(get("wool"))), false);
  assert.equal(bars(get("wool"), balance(book), goodsOf(book)), "You need $100 more.");
  assert.equal(bars(get("parka"), 9999, goodsOf(book)), "It is yours already.");
  assert.equal(bars(get("sandwich"), 9999, { sandwich: 3 }), null);
});
test("nobody gets rich by buying and selling", () => { for (const w of wares) assert.ok(buys(w).sum + sells(w).sum <= 0, w.id); });
test("the small box is opened before the large one, and then it is gone", () => {
  const book = after(buys(get("tin")), buys(get("plasters"))), one = nextOf("mends", goodsOf(book));
  assert.equal(one?.id, "plasters");
  assert.deepEqual(goodsOf([...book, { id: "x", at: 9, ...used(get("plasters")) }]), { tin: 1 });
  assert.equal(nextOf("rounds", goodsOf(book)), null);
});
test("what he wears changes the coat and leaves his trousers and gloves, and goes with the sale", () => {
  const suit = suitOf("parka", { parka: 1 });
  assert.ok(suit);
  assert.deepEqual(suited([1, 2, 3, 2 + 16 * 5], suit), [0x9c2320, 0xe6dfd0, 3, 1 + 4 + 8 + 16 * 5]);
  assert.equal(suitOf("parka", {}), null);
  assert.equal(suitOf("tin", { tin: 1 }), null);
  assert.equal(suitOf(null, { parka: 1 }), null);
});
test("a vest helps once, whatever else he has", () => { assert.equal(armourOf({}), 1); assert.equal(armourOf({ vest: 1, tin: 2 }), get("vest").gives.armour); });
test("the note after a visit says what changed, and nothing when he took it back", () => {
  const s = get("sandwich"), p = get("parka");
  assert.deepEqual(receipt([buys(s), buys(s), buys(p)], 30), { title: "Bought for $170", line: "Sandwich to go (2), Red parka. You have $30." });
  assert.deepEqual(receipt([sells(p)], 340), { title: "Sold for $140", line: "Red parka. You have $340." });
  assert.equal(receipt([buys(p), sells(p)], 200), null);
  assert.equal(receipt([], 200), null);
});
