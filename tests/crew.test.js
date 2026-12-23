import { describe, expect, it } from 'vitest';
import { HIDE, makeCrew } from '../site/js/core/game/crew.js';
import { makeRoutes } from '../site/js/core/game/route.js';
import { rng } from '../site/js/core/geom.js';

const DT = 1 / 30;
const BLOCK = 40;
const STREET = 12;
const inBlock = (v, room) => {
  const at = ((v % (BLOCK + STREET)) + BLOCK + STREET) % (BLOCK + STREET);
  return at > STREET - room && at < STREET + BLOCK + room && !(at < room);
};
const free = (x, z, room = 0) => !(inBlock(x, room) && inBlock(z, room));
const clear = (a, b) => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z));
  for (let k = 1; k < n; k++) if (!free(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
  return true;
};
const routes = makeRoutes({ open: (x, z) => free(x, z, 0.9), size: 2 });
const ways = { clear, free, wide: routes.clear, tight: () => false, search: routes.search };
const CROSSING = { x: 6, z: 6 };
const HIDDEN = { x: 84, z: 32 };
const stand = (at, more) => ({ ...at, vx: 0, vz: 0, looks: 0, ...more });

function hunt(seed, where, seconds, { level = 1, dark = false, begin = true } = {}) {
  const crew = makeCrew({ ...ways, random: rng(seed) });
  const news = [];
  const path = [];
  for (let t = 0; t < 20 && !crew.crew.length; t += DT) crew.update(DT, stand(CROSSING), { level: 0, dark });
  if (begin) crew.start(where(0));
  for (let t = 0; t < seconds; t += DT) {
    for (const n of crew.update(DT, where(t), { level, dark })) news.push({ ...n, t });
    path.push(crew.crew.map(({ id, x, z }) => [id, x, z]));
    if (news.some((n) => n.do === 'caught')) break;
  }
  const at = (what) => news.find((n) => n.do === what)?.t;
  return { crew, news, path, at };
}

describe('wardens', () => {
  it('catch somebody who stands still in the street', () => {
    for (const seed of [1, 2, 3, 4, 5]) expect(hunt(seed, () => stand(CROSSING), 60).at('caught')).toBeLessThan(45);
  });

  it('lose somebody who is out of their sight, look for a while, and then give up', () => {
    const gone = (t) => stand(t < 0.2 ? CROSSING : HIDDEN);
    for (const level of [1, 3, 5]) {
      const { at, crew } = hunt(2, gone, 90, { level });
      expect(at('caught')).toBeUndefined();
      expect(at('quit') - at('lost')).toBeGreaterThan(HIDE[level] - 1.5);
      expect(at('quit') - at('lost')).toBeLessThan(HIDE[level] + 41);
      expect(crew.mood).toBe('calm');
    }
  });

  it('look where they last saw you, and do not know where you are', () => {
    const away = (dx, dz) => (t) =>
      t < 0.2 ? stand(CROSSING) : stand({ x: HIDDEN.x + dx * t, z: HIDDEN.z + dz * t }, { vx: dx, vz: dz });
    const seconds = 6;
    const one = hunt(7, away(3, 0), seconds, { level: 2 });
    const two = hunt(7, away(0, -3), seconds, { level: 2 });
    const same = (run) => run.path.map((crew) => crew.filter(([id]) => id === 1));
    expect(same(one)).toEqual(same(two));
    expect(one.crew.trace).toMatchObject({ x: CROSSING.x, z: CROSSING.z });
  });

  it('never ride through a wall', () => {
    const round = (t) => {
      const s = t * 7;
      return stand({ x: 6 + (s % 156), z: 6 }, { vx: 7 });
    };
    for (const crew of hunt(3, round, 40, { level: 4 }).path)
      for (const [, x, z] of crew) expect(free(x, z, 0.3)).toBe(true);
  });

  it('reach somebody who hides against a wall, but not in a passage too narrow for a bicycle', () => {
    const [half, long] = [1.1, 20];
    const open = (x, z, room = 0) => Math.abs(z) > long + room || Math.abs(x) < half - room || Math.abs(x) > 30 + room;
    const tight = (x, z) => !open(x + 1.5, z) && !open(x - 1.5, z);
    const grid = makeRoutes({ open: (x, z) => open(x, z, 0.6) && !tight(x, z), size: 2 });
    const line = (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2);
      for (let k = 1; k < n; k++) if (!open(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
      return true;
    };
    const caught = (at, seed) => {
      const random = rng(seed);
      const crew = makeCrew({ clear: line, wide: grid.clear, free: open, tight, search: grid.search, random });
      const street = stand({ x: 0, z: long + 12 });
      for (let t = 0; t < 300 && !crew.watched(stand(at), false); t += DT)
        crew.update(DT, street, { level: 0, dark: false });
      crew.start(stand(at));
      for (let t = 0; t < 40; t += DT)
        if (crew.update(DT, stand(at), { level: 1, dark: false }).some((n) => n.do === 'caught')) return true;
      return false;
    };
    for (const seed of [1, 2, 3, 4]) {
      expect(caught({ x: 9, z: long + 0.5 }, seed), `against a wall, ${seed}`).toBe(true);
      expect(caught({ x: 0, z: 6 }, seed), `in the passage, ${seed}`).toBe(false);
    }
  });

  it('do not know a jacket they are not looking for, unless they are close', () => {
    const crew = makeCrew({ ...ways, random: rng(4) });
    for (let t = 0; t < 20 && !crew.crew.length; t += DT) crew.update(DT, stand(CROSSING), { level: 0, dark: false });
    const [w] = crew.crew;
    crew.hear(stand(w));
    const seen = (d, looks) => {
      crew.calm();
      crew.hear(stand(w));
      const me = stand({ x: w.x + Math.sin(w.yaw) * d, z: w.z + Math.cos(w.yaw) * d }, { looks });
      w.think = 0;
      return crew.update(DT, me, { level: 1, dark: false }).some((n) => n.do === 'spotted');
    };
    expect([seen(3, 1), seen(3, 0)]).toEqual([true, true]);
  });

  it('never stay where no street leads to you', () => {
    const cut = (x, z, room = 0) => free(x, z, room) && Math.abs(x - 32) > 30;
    const over = makeRoutes({ open: (x, z) => cut(x, z, 0.9), size: 2, most: 3000 });
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const crew = makeCrew({ ...ways, free: cut, wide: over.clear, search: over.search, random: rng(seed) });
      const seen = [];
      for (let t = 0; t < 60; t += DT) {
        crew.update(DT, stand({ x: -46, z: 6 }), { level: 0, dark: false });
        if (t > 30) seen.push(...crew.crew.map((w) => w.x));
      }
      expect(seen.length).toBeGreaterThan(300);
      expect(Math.max(...seen)).toBeLessThan(5);
    }
  });

  it('come when they hear a shout, and not when nobody is near enough', () => {
    const crew = makeCrew({ ...ways, random: rng(5) });
    expect(crew.hear(stand(CROSSING))).toBe(false);
    for (let t = 0; t < 20 && !crew.crew.length; t += DT) crew.update(DT, stand(CROSSING), { level: 0, dark: false });
    expect(crew.hear(stand({ x: 5000, z: 5000 }))).toBe(false);
    expect(crew.hear(stand(CROSSING))).toBe(true);
    expect(crew.mood).toBe('search');
  });

  it('do not give up before they have come to the place they were called to', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const crew = makeCrew({ ...ways, random: rng(seed) });
      for (let t = 0; t < 20 && !crew.crew.length; t += DT) crew.update(DT, stand(CROSSING), { level: 0, dark: false });
      const place = stand(CROSSING);
      if (!crew.hear(place)) continue;
      let near = 99;
      for (let t = 0; t < 60 && crew.mood !== 'calm'; t += DT) {
        crew.update(DT, stand(HIDDEN), { level: 1, dark: false });
        for (const w of crew.crew) near = Math.min(near, Math.hypot(w.x - place.x, w.z - place.z));
      }
      expect(near).toBeLessThan(12);
    }
  });

  it('send more people for more trouble, and one goes ahead of you', () => {
    const run = (t) => stand({ x: 6 + t * 6, z: 6 }, { vx: 6 });
    const { path, crew } = hunt(6, run, 25, { level: 3 });
    expect(Math.max(...path.map((p) => p.length))).toBe(3);
    expect(crew.crew.some((w) => w.duty === 'cut' || w.duty === 'search')).toBe(true);
  });
});
