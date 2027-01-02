import assert from "node:assert/strict";
import { test } from "node:test";
import { crowdsIn } from "./scene-cache.ts";

const settled = () => new Promise((done) => setTimeout(done, 1));
const crowd = (log: string[], name: string) => async () => ({ name, ends: () => void log.push(name) });

test("a scene has one crowd until it is ended, and a new one afterwards", async () => {
  const log: string[] = [],
    all = crowdsIn(),
    [mall, city] = [{}, {}];
  const first = await all.of(mall, "people", crowd(log, "first"));
  await all.of(city, "people", crowd(log, "city"));
  assert.equal(await all.of(mall, "people", crowd(log, "again")), first);
  await all.of(mall, "props", crowd(log, "props"));
  all.end(mall);
  assert.deepEqual(log, ["first", "props"]);
  assert.equal((await all.of(mall, "people", crowd(log, "second"))).name, "second");
  all.end({});
  assert.deepEqual(log, ["first", "props"]);
});
test("a crowd that is still on its way ends when it arrives", async () => {
  const log: string[] = [],
    all = crowdsIn(),
    scene = {};
  const made = all.of(scene, "people", crowd(log, "late"));
  all.end(scene);
  assert.deepEqual(log, []);
  await made;
  await settled();
  assert.deepEqual(log, ["late"]);
});
test("a crowd that did not come is asked for again", async () => {
  const all = crowdsIn(),
    scene = {};
  await assert.rejects(all.of(scene, "people", () => Promise.reject(new Error("502"))));
  await settled();
  assert.equal((await all.of(scene, "people", crowd([], "next"))).name, "next");
});
test("a crowd whose guards still walk their round ends with the round, and not with the hall", async () => {
  const log: string[] = [],
    all = crowdsIn(),
    hall = {};
  const people = all.of(hall, "people", crowd(log, "people")),
    round = all.holds(hall, "people");
  await all.of(hall, "props", crowd(log, "props"));
  all.end(hall);
  assert.deepEqual(log, ["props"]);
  round();
  await people;
  await settled();
  assert.deepEqual(log, ["props", "people"]);
  round();
  assert.equal(log.length, 2);
});
test("a hall that comes back while guards hold its crowd takes the same one and keeps it", async () => {
  const log: string[] = [],
    all = crowdsIn(),
    hall = {};
  const first = await all.of(hall, "people", crowd(log, "first")),
    round = all.holds(hall, "people");
  all.end(hall);
  assert.equal(await all.of(hall, "people", crowd(log, "second")), first);
  round();
  assert.deepEqual(log, []);
  all.end(hall);
  assert.deepEqual(log, ["first"]);
});
