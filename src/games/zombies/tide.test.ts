import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "../register.ts";
import { begins, countOf, due, flows, sent, type Tide, waveAt, whichOf } from "./tide.ts";

const waves = register.zombies.waves ?? assert.fail(), sorts = register.zombies.sorts ?? assert.fail(), rest = register.zombies.numbers.rest;
/** A round of so many waves in which every one of them lives for `lives` seconds. */
const round = (lives: number, many: number) => {
  const came: { t: number; wave: number }[] = [], log: { t: number; left: number; now: Tide }[] = [];
  let now = begins(0), all: number[] = [];
  for (let t = 0; t < 4000 && now.wave < many; t += 0.1) {
    all = all.filter((at) => t - at < lives);
    now = flows(now, waves, { t, left: all.length, rest });
    if (due(now, waves, { t, left: all.length, rest })) { all.push(t); came.push({ t, wave: now.wave }); now = sent(now, t); }
    log.push({ t, left: all.length, now });
  }
  return { came, log, now };
};
test("the first one sets out at once, and never all at once", () => {
  const { came } = round(12, 1);
  assert.ok(came[0].t < 0.2);
  assert.ok(came.filter(({ t }) => t < 2).length === 1);
});
test("each wave brings what the table says, one after the other, and it goes on after the last", () => {
  const { came } = round(12, waves.length + 3);
  for (let k = 0; k < waves.length + 3; k += 1) assert.equal(came.filter(({ wave }) => wave === k).length, countOf(waveAt(waves, k)), `wave ${k + 1}`);
});
test("no more are about than a wave allows, and the street is empty for no longer than the pause", () => {
  let empty = 0;
  for (const { left, now } of round(30, waves.length).log) { assert.ok(left <= waveAt(waves, now.wave).together); empty = left ? 0 : empty + 0.1; assert.ok(empty < rest); }
});
test("every wave is larger than the one before, also after the last", () => { for (let k = 1; k < waves.length + 5; k += 1) assert.ok(countOf(waveAt(waves, k)) > countOf(waveAt(waves, k - 1)), `wave ${k + 1}`); });
test("the first wave is easy, and every sort is in the table and comes for the first time in a wave of its own", () => {
  assert.deepEqual(Object.keys(waves[0].sorts), ["shuffler"]);
  const seen = new Set<string>();
  for (const { sorts: own } of waves) { const fresh = Object.keys(own).filter((id) => !seen.has(id)); assert.ok(fresh.length <= 1, fresh.join(" ")); for (const id of fresh) { assert.ok(sorts[id], id); seen.add(id); } }
  assert.deepEqual([...seen].sort(), Object.keys(sorts).sort());
});
test("the sorts of a wave come mixed, in the numbers of the table", () => {
  for (const wave of waves) {
    const all = Array.from({ length: countOf(wave) }, (_, k) => whichOf(wave, k));
    for (const [id, n] of Object.entries(wave.sorts)) assert.equal(all.filter((o) => o === id).length, n, id);
  }
  assert.ok(Array.from({ length: 5 }, (_, k) => whichOf(waves[1], k)).includes("runner"));
});
