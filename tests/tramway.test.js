import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { bent } from '../site/js/core/bends.js';
import { lineOf } from '../site/js/core/geom.js';
import { framesOf, placeIn, poseAt, within } from '../site/js/core/tramway.js';

const { tram } = JSON.parse(readFileSync(new URL('../site/models/vehicles.json', import.meta.url), 'utf8'));
const line = lineOf(bent([0, 0, 300, 0, 300, 300, 520, 420]));
const ends = (frame) => tram.parts[frame.part].ends.map((z) => placeIn(frame, [0, 0, z]));

test('neighbouring sections meet at their joint, on curves too', () => {
  for (let u = 0; u < line.len * 2; u += 7) {
    const frames = framesOf(line, poseAt(line.len, u), tram);
    for (let i = 0; i < 4; i++) {
      const [a, b] = [ends(frames[i])[0], ends(frames[i + 1])[tram.sections[i + 1].turn ? 0 : 1]];
      const mine = tram.sections[i].turn ? ends(frames[i])[1] : a;
      expect(Math.hypot(mine.x - b.x, mine.z - b.z), `joint ${i} at ${u}`).toBeLessThan(0.02);
    }
  }
});

test('a tram never jumps, not even where it turns back', () => {
  let was = framesOf(line, poseAt(line.len, 0), tram);
  for (let u = 0.15; u < line.len * 2 + 1; u += 0.15) {
    const now = framesOf(line, poseAt(line.len, u), tram);
    for (const [i, f] of now.entries()) expect(Math.hypot(f.x - was[i].x, f.z - was[i].z)).toBeLessThan(0.6);
    was = now;
  }
});

test('seats, straps, bays and doors lie inside the tram', () => {
  const half = tram.wide / 2;
  for (const {
    ends: [low, high],
    seats,
    straps,
    bays,
    doors,
    room,
  } of Object.values(tram.parts)) {
    for (const [x, y, z] of [...seats, ...straps, ...bays]) {
      expect(Math.abs(x)).toBeLessThan(half - 0.2);
      expect(y).toBeGreaterThanOrEqual(tram.floor);
      expect(z).toBeGreaterThan(low + tram.joint);
      expect(z).toBeLessThan(high - tram.joint);
    }
    for (const z of doors) expect(z - tram.leaf > low && z + tram.leaf < high).toBe(true);
    expect(room[1]).toBeLessThan(half);
  }
});

test('a place in a section and back again', () => {
  const [frame] = framesOf(line, poseAt(line.len, 290), tram);
  const { x, z } = placeIn(frame, [0.4, 0, -1.2]);
  expect(within(frame, x, z).x).toBeCloseTo(0.4, 6);
  expect(within(frame, x, z).z).toBeCloseTo(-1.2, 6);
});
