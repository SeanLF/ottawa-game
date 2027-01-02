import assert from "node:assert/strict";
import { test } from "node:test";
import { lender, nearest, roomIn, type User } from "./lending-pool.ts";

const LIMIT = { most: 2, rests: 2000 };
const shop = () => {
  const made: string[] = [],
    freed: string[] = [],
    one = lender(
      async (id) => {
        made.push(id);
        return id;
      },
      (id) => void freed.push(id),
      LIMIT,
    );
  return { ...one, made, freed };
};
const user = (leave: User["leave"] = (done) => done(), free = () => true): User => ({ free, leave });
const settled = () => new Promise((go) => setTimeout(go));

test("the limit is the distance of the last one that still counts", () => {
  assert.equal(nearest([9, 2, 5, 3], 3), 5);
  assert.equal(nearest([9, 2], 3), Infinity);
  assert.equal(nearest([9, 2], Infinity), Infinity);
});
test("only one that is there and was not wanted for a while gives its place, the longest unwanted first", () => {
  const held = (at: number, there = true) => ({ at, there });
  assert.deepEqual(roomIn([["a", held(0)]], 9000, LIMIT), { gives: null });
  assert.equal(
    roomIn(
      [
        ["a", held(8000)],
        ["b", held(0, false)],
      ],
      9000,
      LIMIT,
    ),
    null,
  );
  assert.deepEqual(
    roomIn(
      [
        ["a", held(900)],
        ["b", held(500)],
      ],
      9000,
      LIMIT,
    ),
    { gives: "b" },
  );
});
test("two who wear one face share it, and it is freed when the last of them has put it down", async () => {
  const { borrow, freed } = shop(),
    puts: (() => void)[] = [],
    later = user((done) => void puts.push(done));
  for (const at of [0, 1]) assert.ok(borrow("a", at, later));
  assert.ok(borrow("b", 5000, later));
  await settled();
  assert.ok(borrow("c", 6000, later));
  assert.equal(puts.length, 2);
  puts[0]();
  assert.deepEqual(freed, []);
  puts[1]();
  assert.deepEqual(freed, ["a"]);
});
test("nobody takes the face of one who is still looked at", async () => {
  const { borrow, wants, made } = shop();
  for (const id of ["a", "b"]) borrow(id, 0, user());
  await settled();
  for (const id of ["a", "b"]) wants(id, 5000);
  assert.equal(borrow("c", 6000, user()), null);
  assert.ok(borrow("c", 7100, user()));
  assert.deepEqual(made, ["a", "b", "c"]);
});
test("a face that comes back before it was put down is not freed under the one who has it", async () => {
  const { borrow, freed } = shop();
  let put = () => {};
  borrow(
    "a",
    0,
    user((done) => {
      put = done;
    }),
  );
  borrow("b", 1, user());
  await settled();
  borrow("c", 5000, user());
  await settled();
  borrow("a", 5001, user());
  put();
  assert.deepEqual(freed, ["b"]);
});
test("a face that did not load leaves its place", async () => {
  const one = lender(() => Promise.reject(new Error("502")), assert.fail, { most: 1, rests: 2000 });
  const first = one.borrow(
    "a",
    0,
    user(() => assert.fail()),
  );
  assert.ok(first);
  await assert.rejects(first, /502/);
  await settled();
  const next = one.borrow(
    "b",
    1,
    user(() => assert.fail()),
  );
  assert.ok(next);
  await assert.rejects(next, /502/);
  await settled();
});
test("a face whose shader is being built keeps its place, however long nobody wants it", async () => {
  const { borrow } = shop();
  let built = false;
  borrow(
    "a",
    0,
    user(undefined, () => built),
  );
  borrow(
    "b",
    0,
    user(undefined, () => built),
  );
  await settled();
  assert.equal(borrow("c", 9000, user()), null);
  built = true;
  assert.ok(borrow("c", 9000, user()));
});
test("a crowd that ends gives back its faces, and a face that nobody wears is let go", async () => {
  const freed: string[] = [],
    left: string[] = [],
    { borrow, back, size } = lender(
      async (id) => id,
      (id) => freed.push(id),
      { most: 2, rests: 2000 },
    ),
    wears = (name: string) =>
      user((done) => {
        left.push(name);
        done();
      }),
    [mall, city] = [wears("mall"), wears("city")];
  void borrow("a", 0, mall);
  void borrow("a", 0, city);
  void borrow("b", 0, mall);
  await settled();
  back("a", mall);
  back("b", mall);
  back("b", mall);
  assert.deepEqual([left, freed, size()], [["mall", "mall"], ["b"], 1]);
  back("a", city);
  assert.deepEqual([freed, size()], [["b", "a"], 0]);
});
