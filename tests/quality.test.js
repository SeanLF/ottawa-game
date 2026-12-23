import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countLate, giveUp, isLate } from '../site/js/core/quality.js';

const start = { ultra: true, chosen: false, ratio: 1.6, density: 1.35, shadows: true };
const downTo = (q) => {
  const steps = [q];
  while (giveUp(steps.at(-1)) !== steps.at(-1)) steps.push(giveUp(steps.at(-1)));
  return steps;
};

test('Ultra that a person switched on is never switched off', () => {
  const steps = downTo({ ...start, chosen: true });
  assert.ok(steps.every((q) => q.ultra && q.shadows));
  assert.equal(steps.at(-1).ratio, 1);
});

test('sharpness goes before Ultra, and Ultra before shadows', () => {
  const steps = downTo(start);
  const first = (gone) => steps.findIndex(gone);
  assert.ok(first((q) => q.ratio < 1.6) < first((q) => !q.ultra));
  assert.ok(first((q) => !q.ultra) < first((q) => !q.shadows));
});

test('a few late frames change nothing, a slow second does', () => {
  const run = (pattern) => {
    let late = 0;
    let acts = 0;
    for (const slow of pattern) {
      const next = countLate(late, slow);
      late = next.late;
      acts += next.act;
    }
    return acts;
  };
  assert.equal(
    run(
      Array(300)
        .fill(0)
        .map((_, i) => i % 4 === 0),
    ),
    0,
  );
  assert.equal(run(Array(60).fill(true)), 1);
});

test('chosen Ultra may run at 30 frames a second', () => {
  assert.equal(isLate({ ...start, chosen: true }, 1 / 31), false);
  assert.equal(isLate(start, 1 / 31), true);
});
