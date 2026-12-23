import { describe, expect, it } from 'vitest';
import {
  makeBucket,
  makeTrack,
  nameOf,
  packShot,
  packState,
  readShot,
  readState,
  readWho,
} from '../site/js/core/room.js';

const state = { kind: 1, x: 480.25, y: 0.3, z: -330.5, yaw: 1.2, v: 7.5, lean: -0.3 };
const wire = packState(state);
const swap = (at, value) => wire.map((v, i) => (i === at ? value : v));

describe('a state from someone else', () => {
  it('comes back as it was sent, to the centimetre', () => {
    const back = readState(JSON.parse(JSON.stringify(wire)));
    for (const key of Object.keys(state)) expect(back[key], key).toBeCloseTo(state[key], 2);
  });

  it.each([
    ['NaN', swap(1, Number.NaN)],
    ['infinity', swap(3, Number.POSITIVE_INFINITY)],
    ['a string', swap(1, '48025')],
    ['null inside', swap(5, null)],
    ['an unknown kind', swap(0, 9)],
    ['half a kind', swap(0, 0.5)],
    ['too short', wire.slice(0, 4)],
    ['an object', { kind: 1, x: 1 }],
    ['nothing', undefined],
  ])('is dropped when it holds %s', (_, raw) => {
    expect(readState(raw)).toBeNull();
  });

  it('is clamped when a number is huge', () => {
    const far = readState([1, 1e300, 1e300, -1e300, 1e300, 1e300, 1e300]);
    expect(Math.abs(far.x)).toBeLessThanOrEqual(24000);
    expect(Math.abs(far.z)).toBeLessThanOrEqual(24000);
    expect(far.y).toBeLessThanOrEqual(400);
    expect(Math.abs(far.yaw)).toBeLessThanOrEqual(Math.PI + 1e-9);
    expect(far.v).toBeLessThanOrEqual(15);
    expect(Math.abs(far.lean)).toBeLessThanOrEqual(1.5);
  });

  it('loses anything extra', () => {
    const more = Object.assign([...wire, '<b>hi</b>'], { evil: 1 });
    expect(Object.keys(readState(more)).sort()).toEqual(Object.keys(state).sort());
  });
});

describe('a name', () => {
  it('is made here from two numbers, never from text that was sent', () => {
    expect(nameOf(readWho([0, 0]))).toMatch(/^\w+ \w+$/);
    for (const raw of [['Sean', 0], [0, 999], [-1, 0], [0.5, 0], 'Sean', null, [Number.NaN, 0]])
      expect(readWho(raw)).toBeNull();
  });
});

describe('a thrown or kicked ball', () => {
  const shot = { kind: 'snowball', x: 1, y: 1.4, z: 2, vx: 9, vy: 3, vz: -4 };

  it('comes back as it was sent', () => {
    expect(readShot(packShot(shot))).toEqual(shot);
  });

  it('is dropped when wrong and slowed when too fast', () => {
    expect(readShot(['crate', 1, 1, 1, 1, 1, 1])).toBeNull();
    expect(readShot(['constructor', 1, 1, 1, 1, 1, 1])).toBeNull();
    expect(readShot(['snowball', 1, 1, 1, Number.NaN, 1, 1])).toBeNull();
    const fast = readShot(['snowball', 0, 0, 0, 1e9, 1e9, 1e9]);
    expect(Math.hypot(fast.vx, fast.vy, fast.vz)).toBeLessThan(60);
  });
});

describe('smoothing between two states', () => {
  const at = (x, yaw = 0) => ({ ...state, x, yaw });

  it('stays between them and never runs past the last one', () => {
    const track = makeTrack();
    track.push(at(0), 0);
    track.push(at(1), 0.08);
    track.push(at(3), 0.16);
    let before = 0;
    for (let t = 0; t < 1; t += 0.01) {
      const { x } = track.at(t).state;
      expect(x).toBeGreaterThanOrEqual(before);
      expect(x).toBeLessThanOrEqual(3);
      before = x;
    }
    expect(before).toBe(3);
  });

  it('turns the short way round', () => {
    const track = makeTrack();
    track.push(at(0, 3), 0);
    track.push(at(0, -3), 0.1);
    expect(Math.abs(track.at(0.05).state.yaw)).toBeGreaterThan(3);
  });

  it('stands still through a silence, then moves', () => {
    const track = makeTrack();
    track.push(at(0), 0);
    track.push(at(1), 10);
    expect(track.at(5).state.x).toBe(0);
    expect(track.at(10).state.x).toBe(1);
  });

  it('fades out and in over a jump of more than 40 m, and is never drawn between', () => {
    const track = makeTrack();
    track.push(at(0), 0);
    track.push(at(0.1), 1);
    track.push(at(500), 1.08);
    let least = 1;
    for (let t = 0.9; t < 2.5; t += 0.01) {
      const { state: s, shown } = track.at(t);
      expect(s.x < 1 || s.x === 500).toBe(true);
      least = Math.min(least, shown);
    }
    expect(least).toBeLessThan(0.1);
    expect(track.at(2.5)).toMatchObject({ shown: 1, state: { x: 500 } });
  });
});

it('a bucket lets a burst through and then only its rate', () => {
  const take = makeBucket(4, 4);
  const passed = Array.from({ length: 200 }, (_, i) => take(i / 100)).filter(Boolean).length;
  expect(passed).toBeGreaterThanOrEqual(10);
  expect(passed).toBeLessThanOrEqual(12);
});
