import assert from "node:assert/strict";
import { test } from "node:test";
import feats from "../achievements/feats.json" with { type: "json" };
import {
  type Book,
  balance,
  closed,
  fined,
  folded,
  joined,
  money,
  opened,
  paid,
  saysFined,
  saysPaid,
  table,
} from "./rules.ts";

const at = (book: Book, k: number, sum: number, id = `e-${k}`): Book => joined(book, [{ id, at: k, sum, says: "x" }]),
  begins = opened(null);
test("he starts with 200 dollars, also when what was saved cannot be read", () => {
  for (const text of [null, undefined, "", "{", "null", "[]", '{"entries":7}'])
    assert.equal(balance(opened(text)), 200, String(text));
});
test("a book comes back as it was saved, without an entry that does not fit", () => {
  const book = at(at(begins, 5, 70), 9, -30),
    broken = JSON.parse(closed(book)) as { entries: unknown[] };
  assert.deepEqual(opened(closed(book)), book);
  assert.equal(balance(opened(JSON.stringify({ entries: [...broken.entries, { id: "z", at: 3, sum: "much" }] }))), 240);
});
test("two windows lose nothing and count nothing twice", () => {
  const both = at(begins, 1, 100),
    a = at(both, 2, 70),
    b = at(both, 3, -50);
  assert.equal(balance(joined(a, b)), 320);
  assert.deepEqual(joined(a, b), joined(b, a));
  assert.deepEqual(joined(joined(a, b), a), joined(a, b));
});
test("a full book is shortened and holds the same money, also beside a window that still has the long one", () => {
  let long = begins;
  for (let k = 1; k <= 30; k++) long = at(long, Math.ceil(k / 3), k, `l-${k}`);
  const short = folded(long, 20);
  assert.ok(short.length <= 14 && short.length < long.length);
  assert.equal(balance(short), balance(long));
  assert.equal(balance(joined(short, long)), balance(long));
  assert.equal(balance(joined(at(short, 99, 5), long)), balance(long) + 5);
  assert.equal(folded(begins), begins);
});
test("no fine takes him below the floor, and none ever gives him money", () => {
  assert.deepEqual(
    [fined(340, 50).sum, fined(200, 300).sum, fined(340, 12000).sum, fined(-200, 12000).sum, fined(-150, 600).sum],
    [-50, -300, -540, 0, -50],
  );
  assert.equal(Math.abs(fined(table.floor - 10, 5).sum), 0);
});
test("the note after a fine says the whole fine and where he stands", () => {
  assert.deepEqual(saysFined(340, 50), { title: "Fine: $50", line: "You have $290." });
  assert.deepEqual(saysFined(200, 300), { title: "Fine: $300", line: "You owe $100." });
  assert.deepEqual(saysFined(340, 12000), {
    title: "Fine: $12,000",
    line: "You had $340, now you owe $200. The city writes off the rest. Oh great, guess city taxes will go up again.",
  });
  assert.deepEqual(saysFined(-50, 12000), {
    title: "Fine: $12,000",
    line: "You owed $50, now you owe $200. The city writes off the rest. Oh great, guess city taxes will go up again.",
  });
  assert.deepEqual(saysPaid(-200, { sum: 70, says: "Point won" }), { title: "Point won: $70", line: "You owe $130." });
});
test("from the floor one job of two to three minutes brings him back to zero", () => {
  for (const { says, sum, job } of table.pays) assert.ok(table.floor + sum * job >= 0, says);
});
test("a lost round or point pays nothing, and a paintball round is not a zombie round", () => {
  for (const [what, kind] of [
    ["over", "zombies lost"],
    ["point", "tennis lost"],
    ["cured", "adult"],
    ["fined", ""],
    ["took", "bus"],
  ] as const)
    assert.equal(paid({ what, kind, much: 1 }), null, kind);
  assert.notEqual(
    paid({ what: "over", kind: "zombies won", much: 1 })?.says,
    paid({ what: "over", kind: "paintball won", much: 1 })?.says,
  );
  for (const { id, when } of feats)
    if (when.event === "over") assert.ok("kinds" in when && !when.kinds?.includes("paintball won"), id);
});
test("a sum shown in one time and in the other is the same money", () => {
  const worth = (s: string): number =>
    s.endsWith("¢") ? Number(s.slice(0, -1)) / 100 : Number(s.replace(/[$,]/g, ""));
  for (let sum = 1; sum < 260000; sum += 1 + Math.floor(sum / 40)) {
    const old = worth(money(sum, true)),
      step = old < 1 ? 0.01 : old < 10 ? 0.05 : 1;
    assert.equal(worth(money(sum)), sum);
    assert.ok(Math.abs(old - sum / table.old) <= step / 2 + 1e-9, `${sum}: ${money(sum)} and ${money(sum, true)}`);
  }
  assert.deepEqual(
    [0, 10, 29.9, 200, 299.9, 500, 12000].map((n) => money(n, true)),
    ["$0", "33¢", "$1", "$6.65", "$10", "$17", "$400"],
  );
  assert.equal(money(-600, true), "−$20");
});
