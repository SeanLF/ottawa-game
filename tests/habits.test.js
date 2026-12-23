import { describe, expect, it } from 'vitest';
import { rng } from '../site/js/core/geom.js';
import { makeHabits } from '../site/js/core/habits.js';
import { makeLane } from '../site/js/core/lanes.js';
import { box, gap, makeSpace, round } from '../site/js/core/space.js';

const STREET = 120;
const lane = (n, a, seed) => makeLane(a, a.length > 8, `lane ${n}`, seed);

function street({ walkers = 40, seed = 3, things = true } = {}) {
  const random = rng(seed);
  const space = makeSpace(4);
  if (things)
    for (let x = 6; x < STREET; x += 5) {
      space.add(round(x, 2, 0.35));
      space.add(box(x + 2.4, 3.4, 0.3, 2.4, 0.8, 1));
    }
  const habits = makeHabits({ random });
  habits.setLanes(
    Array.from({ length: walkers }, (_, n) => {
      const z = random() * 6;
      const [a, b] = random() < 0.5 ? [0, STREET] : [STREET, 0];
      return lane(n, [a, z, b, z, 0.9 + random() * 0.7, random(), random(), 0.3], n * 1.37 + 0.2);
    }),
  );
  const around = {
    ...{ t: 0, at: { x: 60, z: 3 }, reach: 90, most: 300, me: null, hour: 'midday', winter: false, threats: [] },
    ...{ blocked: (x, z, r) => space.occupied(x, z, r), ground: () => 0.3, door: () => null },
  };
  const run = (seconds, each = () => {}, hz = 60) => {
    for (let i = 0; i < seconds * hz; i++) {
      around.t += 1 / hz;
      each(around, 1 / hz);
      habits.step(1 / hz, around);
    }
  };
  return { habits, around, space, run, all: () => [...habits.people.values()] };
}
const inside = (space, p) => {
  let deep = 0;
  space.near(p.x, p.z, 1, (t) => {
    deep = Math.min(deep, gap(t, p.x, p.z));
    return false;
  });
  return deep < -0.02;
};
const runner = (more) => ({ x: 60, z: 3, vx: 0, vz: 0, r: 0.35, yaw: 0, bike: false, ...more });

describe('people in a street full of tables', () => {
  it('walk round everything that stands there', () => {
    const { run, all, space } = street();
    let walked = 0;
    run(40, () => {
      for (const p of all()) {
        expect(inside(space, p)).toBe(false);
        walked += p.moved;
      }
    });
    expect(walked / all().length).toBeGreaterThan(25);
  });

  it('find their way out of a stall that was not there when they came', () => {
    const { run, all, space } = street({ things: false });
    run(4);
    for (const p of all()) space.add(box(p.x, p.z, 0.4, 2.7, 1.3, 1.1));
    run(4);
    expect(all().filter((p) => inside(space, p))).toEqual([]);
  });

  it('are never so many that you cannot see the street', () => {
    for (const sign of [1, -1]) {
      const { habits, run, all } = street({ walkers: 0 });
      habits.setLanes(
        Array.from({ length: 500 }, (_, n) =>
          lane(n, [0, n % 7, STREET, n % 7, 1.2, (n * 0.618) % 1, 0.5, 0.3], sign * n * 7.37),
        ),
      );
      run(3);
      expect(all().length).toBeGreaterThan(15);
      expect(all().length).toBeLessThan(130);
    }
  });

  it('do not stand in each other', () => {
    const { run, all } = street({ walkers: 60 });
    let [close, seen] = [0, 0];
    run(3);
    run(30, () => {
      const list = all();
      for (const [i, p] of list.entries())
        for (const o of list.slice(i + 1)) {
          seen++;
          if (Math.hypot(p.x - o.x, p.z - o.z) < 0.3) close++;
        }
    });
    expect(close / seen).toBeLessThan(0.0002);
  });

  it('cover the same ground at 30 and at 120 frames a second', () => {
    const [slow, fast] = [30, 120].map((hz) => {
      const { run, all } = street({ walkers: 12, things: false });
      let metres = 0;
      run(
        20,
        () => {
          for (const p of all()) metres += p.moved;
        },
        hz,
      );
      return metres;
    });
    expect(Math.abs(slow - fast) / fast).toBeLessThan(0.08);
  });
});

describe('somebody who meets you', () => {
  it('gets out of the way of a bicycle and says so', () => {
    let hits = 0;
    let words = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { run, all, around, habits } = street({ walkers: 14, seed, things: false });
      run(1);
      const me = runner({ x: 20, bike: true, vx: 7, yaw: Math.PI / 2 });
      around.me = me;
      run(10, (_, dt) => {
        me.x += me.vx * dt;
        words += habits.heard().filter((h) => h.said === 'slow').length;
        if (all().some((p) => Math.hypot(p.x - me.x, p.z - me.z) < 0.4)) hits++;
      });
    }
    expect(hits).toBeLessThan(6);
    expect(words).toBeGreaterThan(3);
  });

  it('moves over when you ring', () => {
    const { habits, around, run } = street({ walkers: 0, things: false });
    habits.setLanes([lane(0, [40, 3, 100, 3, 1.2, 0.1, 0, 0.3], 4.2)]);
    run(1);
    const p = habits.people.get('lane 0');
    around.me = runner({ x: p.x - 9, z: p.z, bike: true, yaw: Math.PI / 2 });
    habits.ring(around.me);
    run(1.2);
    expect(Math.abs(p.z - 3)).toBeGreaterThan(0.9);
    run(1);
    expect(p.mood).toBe(null);
  });

  it('turns its head to you, never its neck', () => {
    const { habits, around, run, all } = street({ walkers: 0, things: false });
    habits.setLanes([lane(0, [58, 3, 58, 4, 0, 0, 0, 0.3], 4.2)]);
    run(0.2);
    around.me = runner({ x: 60, z: 4.5 });
    let most = 0;
    run(12, () => {
      most = Math.max(most, all()[0]?.gaze ?? 0);
      expect(Math.abs(all()[0]?.gaze ?? 0)).toBeLessThan(1.3);
    });
    expect(most).toBeGreaterThan(0.4);
  });
});

describe('what the game may ask', () => {
  it('stops somebody, turns them to the place and lets them go again', () => {
    const { habits, run } = street({ walkers: 0, things: false });
    habits.setLanes([lane(0, [40, 3, 100, 3, 1.2, 0.2, 0, 0.3], 4.2)]);
    run(1);
    const p = habits.people.get('lane 0');
    expect(habits.react('lane 0', 'point', { x: p.x, z: p.z + 20 }, 2)).toBe(true);
    run(1.5);
    expect(Math.hypot(p.vx, p.vz)).toBeLessThan(0.05);
    expect(p.hand).toBe('point');
    expect(Math.abs(p.yaw)).toBeLessThan(0.25);
    run(2.5);
    expect(p.hand).toBe('');
    expect(Math.hypot(p.vx, p.vz)).toBeGreaterThan(1);
  });

  it('says no for somebody who is not there', () => {
    expect(street().habits.react('nobody', 'shout', { x: 0, z: 0 })).toBe(false);
  });

  it('makes those close by run and those further off look', () => {
    const { habits, run, all } = street({ things: false });
    run(1);
    const before = new Map(all().map((p) => [p.id, Math.hypot(p.x - 60, p.z - 3)]));
    const close = all().filter((p) => before.get(p.id) < 5);
    const further = all().filter((p) => before.get(p.id) > 9 && before.get(p.id) < 20);
    habits.fright(60, 3);
    run(0.7);
    for (const p of close) expect(Math.hypot(p.x - 60, p.z - 3)).toBeGreaterThan(before.get(p.id));
    for (const p of further) expect(p.mood?.what).toBe('stare');
    run(12);
    expect(all().every((p) => !p.mood)).toBe(true);
  });
});

describe('places with a habit', () => {
  const place = (kind, spots, more = {}) => {
    const made = street({ walkers: 24, things: false, ...more });
    made.habits.addSpots(kind, spots, 0.24);
    return made;
  };
  const sitting = (all) => all().filter((p) => p.pose === 'sit' && p.does === 'stay');

  it('gives every chair to one person at most, at its height, facing the table', () => {
    const { run, all } = place(
      'cafe',
      Array.from({ length: 12 }, (_, k) => [40 + k * 4, 12, 0.4]),
    );
    run(2);
    const sat = sitting(all);
    expect(sat.length).toBeGreaterThan(6);
    expect(new Set(sat.map((p) => p.slot)).size).toBe(sat.length);
    for (const p of sat) {
      expect(p.y).toBeCloseTo(0.7, 1);
      const table = { x: p.scene.x - p.x, z: p.scene.z - p.z };
      expect(Math.cos(Math.atan2(table.x, table.z) - p.yaw)).toBeGreaterThan(0.95);
    }
  });

  it('keeps coming and going', () => {
    const { run, all } = place('bench', [
      [50, 8, 0],
      [60, 8, 0],
      [70, 8, 0],
    ]);
    const who = new Set();
    run(400, () => {
      for (const p of sitting(all)) who.add(p.id);
    });
    expect(who.size).toBeGreaterThan(6);
  });

  it('moves a queue up and never leaves a hole in it', () => {
    const { habits, run } = place('stall', [
      [50, 9, 0],
      [60, 9, 0],
      [70, 9, 0],
    ]);
    const served = new Set();
    run(120, () => {
      for (const { slots } of habits.scenes.values()) if (slots[1].who) served.add(slots[1].who);
    });
    expect(served.size).toBeGreaterThan(5);
    run(3);
    for (const { slots } of habits.scenes.values()) {
      const waits = slots.slice(1).map((s) => s.who && habits.people.get(s.who).does === 'stay');
      expect(waits.lastIndexOf(true)).toBeLessThanOrEqual(waits.filter(Boolean).length);
    }
  });

  it('closes the stalls at night', () => {
    const { run, all, around } = place('stall', [[60, 9, 0]]);
    around.hour = 'midnight';
    run(3);
    expect(all().filter((p) => p.scene)).toEqual([]);
  });

  it('lets people get on a tram', () => {
    const { habits, run, all, around } = place('stop', [[60, 9, Math.PI / 2, 'line 1']], { walkers: 0 });
    run(1);
    const waiting = all().length;
    expect(waiting).toBeGreaterThan(1);
    around.door = () => ({ x: 60, z: 7.4 });
    habits.tramAt('line 1');
    run(9);
    expect(all().length).toBeLessThan(waiting);
  });
});
