import { expect, test } from 'vitest';
import { bent } from '../site/js/core/bends.js';
import { lineOf, toLine } from '../site/js/core/geom.js';
import { turn } from '../site/js/core/spring.js';

const turns = (p) => {
  const out = [];
  for (let i = 4; i < p.length; i += 2) {
    const heading = (k) => Math.atan2(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    out.push(Math.abs(turn(heading(i) - heading(i - 2))));
  }
  return out;
};

test('a right angle becomes a curve a tram can take, with the same ends', () => {
  const p = [0, 0, 100, 0, 100, 120];
  const q = bent(p);
  expect(q.slice(0, 2)).toEqual([0, 0]);
  expect(q.slice(-2)).toEqual([100, 120]);
  expect(Math.max(...turns(q))).toBeLessThan(0.25);
  const line = lineOf(p);
  for (let i = 0; i < q.length; i += 2) expect(toLine(line, q[i], q[i + 1])).toBeLessThan(4.1);
});

test('a straight line stays where it was', () => {
  const q = bent([0, 0, 40, 30, 80, 60]);
  for (let i = 0; i < q.length; i += 2) expect(Math.abs(q[i] * 0.6 - q[i + 1] * 0.8)).toBeLessThan(0.01);
});

test('bends the same way wherever the line lies', () => {
  const p = [0, 0, 60, 0, 70, 12];
  const here = bent(p);
  const far = bent(p.map((v, i) => v + (i % 2 ? 5000 : 12000)));
  expect(far.length).toBe(here.length);
  far.forEach((v, i) => {
    expect(Math.abs(v - (i % 2 ? 5000 : 12000) - here[i])).toBeLessThan(0.02);
  });
});
