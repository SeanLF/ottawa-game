import { expect, test } from 'vitest';
import { onAnyPath } from '../site/js/core/geom.js';

test('a tree planted on a cycle track is refused, one beside it is kept', () => {
  const paved = onAnyPath([{ p: [0, 0, 300, 0, 300, 200], half: 7.4 }]);
  expect(paved(150, 4.75)).toBe(true);
  expect(paved(150, -7.3)).toBe(true);
  expect(paved(295, 120)).toBe(true);
  expect(paved(150, 7.5)).toBe(false);
  expect(paved(-9, 0)).toBe(false);
});

test('each path keeps its own width', () => {
  const paved = onAnyPath([
    { p: [0, 0, 100, 0], half: 7.4 },
    { p: [0, 500, 100, 500], half: 3.6 },
  ]);
  expect(paved(50, 5)).toBe(true);
  expect(paved(50, 505)).toBe(false);
});
