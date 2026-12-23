import { describe, expect, it } from 'vitest';
import { makeCity } from '../site/js/app/play/city.js';
import { lockStones } from '../site/js/core/footing.js';
import { makeLand } from '../site/js/core/land.js';
import { level, onLevel } from '../site/js/core/lanes.js';
import { alongLocks, coping, gateAt, inLocks, LOCKS, towpath } from '../site/js/core/locks.js';
import { gap } from '../site/js/core/space.js';

const { count, half, lane, landing, stairs } = LOCKS;
const gates = Array.from({ length: count + 1 }, (_, k) => k);
const flat = { heightAt: () => 0, kindAt: () => 'none' };
const falls = { ...flat, heightAt: (x, z) => (alongLocks(x, z).t > 300 ? -22.2 : 0) };
const rim = makeLand(falls, { surfaceAt: () => undefined });
const cityOn = (land, { water = [], bridges = [], ground = [], winter = false } = {}) => {
  const lots = { x: [], z: [], cells: new Map() };
  const city = makeCity({ G: { water, land: ground, bridges }, lots, lines: [], rim: land, snowy: () => winter });
  city.look(0, 0);
  return city;
};
const atLocks = (city) => (t, a) => city.ground(...inLocks(t, a));

describe('the ground at the locks', () => {
  const city = cityOn(rim);
  const ground = atLocks(city);

  it.each(gates)('carries you over gate %i on its planks, with water on both sides', (k) => {
    for (let a = -half + 0.1; a < half; a += 0.35) {
      const t = gateAt(k) - 1.75 * (1 - Math.abs(a) / half);
      expect(ground(t, a)).toBeCloseTo(coping(k - 1) + 0.22, 5);
      expect(city.wet(...inLocks(t, a))).toBe(false);
      for (const beside of [-1.2, 1.2]) expect(city.wet(...inLocks(t + beside, a))).toBe(true);
    }
  });

  it('comes down the stairs in steps you can walk', () => {
    for (const side of [-lane, lane])
      for (let t = 12; t < gateAt(count) + landing + stairs; t += 0.2)
        expect(ground(t, side) - ground(t + 0.2, side)).toBeLessThan(0.13);
    expect(ground(gateAt(count) + landing + stairs, lane)).toBeLessThan(-22);
  });

  it('drops from the lock wall at each gate, where no stairs are drawn', () => {
    for (const k of gates.slice(1, count)) {
      const t = gateAt(k) + landing;
      expect(ground(t - 0.05, half + 0.5)).toBeCloseTo(coping(k - 1), 5);
      expect(ground(t + 0.05, half + 0.5)).toBeCloseTo(coping(k), 5);
    }
  });

  it('leaves the stairs free of walls and winches', () => {
    for (const stone of lockStones(rim))
      for (const side of [-lane, lane])
        for (let t = 8; t < 330; t += 0.5) {
          const [x, z] = inLocks(t, side);
          expect(gap(stone, x, z) > 0.4 || stone.high < towpath(t) + 0.2).toBe(true);
        }
  });

  it('is dry street where pavement covers the head of the locks', () => {
    const paved = [
      [-12, -30],
      [-12, 30],
      [-1, 30],
      [-1, -30],
    ].flatMap(([t, a]) => inLocks(t, a));
    const covered = cityOn(rim, { ground: [[paved]] });
    covered.look(...inLocks(0, 0));
    const [open, under] = [inLocks(3, 0), inLocks(-4, 0)];
    expect([covered.ground(...under), covered.wet(...under)]).toEqual([0.3, false]);
    expect(covered.wet(...open)).toBe(true);
    expect(alongLocks(...open).t).toBeCloseTo(3, 5);
  });
});

describe('the ground at a bridge', () => {
  it.each([0, 1, 2, 3])('is a deck of its own width for a bridge of kind %i', (kind) => {
    const city = cityOn(flat, { bridges: [[0, -30, 0, 30, kind]] });
    expect(city.ground(0, 0)).toBeGreaterThan(1);
    for (const x of [-9, 9, 60]) expect(city.ground(x, 0)).toBe(0.3);
  });

  it('is the valley floor while you walk under the bridge, and the deck while you are up', () => {
    const valley = { ...flat, heightAt: () => -20 };
    const city = cityOn(valley, { bridges: [[0, -30, 0, 30, 1]] });
    expect(city.ground(0, 0)).toBeGreaterThan(1);
    expect(city.look(0, 0, -20)).toBe(true);
    expect(city.ground(0, 0)).toBe(-20);
    expect(city.look(0, 0, -3)).toBe(false);
    expect(city.look(0, 0, 0.3)).toBe(true);
    expect(city.ground(0, 0)).toBeGreaterThan(1);
  });
});

describe('the walks of the crowd', () => {
  const cliff = (x) => (x > 100 ? -20 : 0);
  it('stay on level ground', () => {
    expect(level(cliff, 0, 0, 90, 0)).toBe(true);
    expect(level(cliff, 0, 0, 180, 0)).toBe(false);
    expect(level((x) => (x > 40 && x < 52 ? -20 : 0), 0, 0, 90, 0)).toBe(false);
  });

  it('lose only the lanes that leave it, in the same order', () => {
    const lanes = [0, 1, 2, 3].flatMap((k) => [k * 40, 0, k * 40 + 30, 0, 1, 0, 0, k]);
    onLevel(cliff, lanes, 0);
    expect(lanes.filter((_, i) => i % 8 === 7)).toEqual([0, 1]);
    const later = [0, 1, 2, 3].flatMap((k) => [k * 40 + 80, 0, k * 40 + 110, 0, 1, 0, 0, k]);
    onLevel(cliff, later, 24);
    expect(later.filter((_, i) => i % 8 === 7)).toEqual([0, 1, 2]);
  });
});
