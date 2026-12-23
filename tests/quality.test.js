import { expect, test } from 'vitest';
import { countLate, giveUp, isLate } from '../site/js/core/quality.js';

const start = { ultra: true, chosen: false, ratio: 1.6, density: 1.35, shadows: true };
const downFrom = (q) => {
  const steps = [q];
  while (giveUp(steps.at(-1)) !== steps.at(-1)) steps.push(giveUp(steps.at(-1)));
  return steps;
};
const actsIn = (frames) => {
  let late = 0;
  let acts = 0;
  for (const slow of frames) {
    const next = countLate(late, slow);
    late = next.late;
    if (next.act) acts++;
  }
  return acts;
};

test('Ultra that a person switched on is never switched off', () => {
  const steps = downFrom({ ...start, chosen: true });
  expect(steps.every((q) => q.ultra && q.shadows)).toBe(true);
  expect(steps.at(-1).ratio).toBeCloseTo(1);
});

test('sharpness goes before Ultra, and Ultra before shadows', () => {
  const steps = downFrom(start);
  const first = (gone) => steps.findIndex(gone);
  expect(first((q) => q.ratio < 1.6)).toBeLessThan(first((q) => !q.ultra));
  expect(first((q) => !q.ultra)).toBeLessThan(first((q) => !q.shadows));
});

test('a few late frames change nothing, a slow second does', () => {
  expect(actsIn(Array.from({ length: 300 }, (_, i) => i % 4 === 0))).toBe(0);
  expect(actsIn(Array.from({ length: 60 }, () => true))).toBe(1);
});

test('chosen Ultra may run at 30 frames a second', () => {
  expect(isLate({ ...start, chosen: true }, 1 / 31)).toBe(false);
  expect(isLate(start, 1 / 31)).toBe(true);
});
