import assert from "node:assert/strict";
import { test } from "node:test";
import { people as drivers } from "../../play/police/drivers.ts";
import { attired, passes, table } from "./attire.ts";
import { rowOf } from "./clothes.ts";
import type { Member } from "./habits.ts";
import wardrobe from "./wardrobe.json" with { type: "json" };

const all = [0, 1].flatMap(attired),
  idOf = ({ body, model }: { body: string; model: string }): string => `${body}-${model}`;
test("nobody aims at, bites or throws out those in a sari, a kurta or a turban, in any season", () => {
  assert.equal(all.length, table.people.length * 2);
  for (const one of all) assert.equal(rowOf(idOf(one)).spared, true, idOf(one));
});
test("what they wear spares them and not who they are: the same body in other clothes is anybody", () => {
  for (const { body } of all) {
    assert.ok(body in wardrobe.people, `${body} walks in the city`);
    assert.notEqual(rowOf(body).spared, true);
    assert.notEqual(rowOf(`${body}-suit-1`).spared, true);
  }
});
test("none of them sits at a wheel", () => {
  for (const one of all) assert.ok(!drivers.includes(idOf(one)));
});
test("they wear a coat when it is cold, over the same dress", () => {
  for (const [k, cold] of attired(1).entries()) {
    const warm = attired(0)[k];
    assert.equal(cold.sheet, warm.sheet);
    assert.notEqual(cold.model, warm.model);
    assert.ok(cold.wear[0] > 0);
    assert.deepEqual(warm.wear, [0, 0, 0, 0]);
  }
  assert.equal(attired(table.coat)[0].model, attired(1)[0].model);
});
test("only somebody grown who walks or stands there can be one of them", () => {
  const one = (m: Partial<Member>): boolean => passes({ as: "adult", act: "walk", ...m });
  assert.ok(one({}) && one({ act: "stand" }) && one({ as: "plain" }));
  for (const m of [
    { as: "child" },
    { as: "suit" },
    { as: "sporty" },
    { act: "jog" },
    { act: "sleeps" },
    { act: "asks" },
    { pack: true },
  ] satisfies Partial<Member>[])
    assert.ok(!one(m), JSON.stringify(m));
});
