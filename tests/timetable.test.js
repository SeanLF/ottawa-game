import { describe, expect, it } from 'vitest';
import { makeTimetable, wait } from '../site/js/app/play/timetable.js';

const table = makeTimetable(5200);
const every = (step) => Array.from({ length: Math.floor((table.cycle * 1.5) / step) }, (_, i) => i * step);

describe('a tram timetable', () => {
  it('only goes forward, never faster than 9 m/s, and never jumps', () => {
    let before = table.at(0).u;
    for (const t of every(0.1).slice(1)) {
      const { u } = table.at(t);
      const step = (u - before + table.lap) % table.lap;
      expect(step).toBeLessThan(0.91);
      before = u;
    }
  });

  it('stands at each stop long enough to walk 25 m to it, and stops are at most 500 m apart', () => {
    for (const [i, stop] of table.stops.entries()) {
      expect(stop.leave - stop.arrive).toBeGreaterThanOrEqual(25 / 1.9);
      expect(table.at(stop.arrive + 1)).toMatchObject({ v: 0, stop: i });
      expect(table.at(stop.leave - 0.1).u).toBeCloseTo(stop.u);
      const next = table.stops[(i + 1) % table.stops.length];
      expect((next.u - stop.u + table.lap) % table.lap).toBeLessThan(500);
    }
  });

  it('names the next stop and how far it is while it moves', () => {
    const { next, metres, stop } = table.at(table.stops[2].leave + 5);
    expect([next, stop]).toEqual([3, null]);
    expect(metres).toBeGreaterThan(300);
  });

  it('says how long until it is at a stop, and nothing while it stands there', () => {
    const stop = table.stops[4];
    expect(wait(table, 4, stop.arrive - 30)).toBeCloseTo(30);
    expect(wait(table, 4, stop.arrive + 2)).toBe(0);
    expect(wait(table, 4, stop.leave + 1)).toBeCloseTo(table.cycle - (stop.leave - stop.arrive) - 1);
  });
});
