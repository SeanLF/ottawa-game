import { beforeAll, describe, expect, it } from 'vitest';
import { loadPhysics } from '../site/js/app/play/physics.js';
import { makePlain } from '../site/js/app/play/plain.js';
import { makeRider, settle, steer } from '../site/js/app/play/rider.js';
import { walk } from '../site/js/app/play/walker.js';

const STEP = 1 / 60;
const wall = (z, more) => ({ id: z, x: 0, z, l: 200, d: 2, sin: 0, cos: 1, height: 9, ...more });
const free = { go: 0, turn: 0, fast: false, brake: false };
const onward = { ahead: 1, side: 0, facing: 0, how: 'jog' };
const land = (obstacles, more) => ({
  obstaclesNear: () => obstacles,
  blocked: (x, z, m) =>
    obstacles.some((o) => {
      const dx = x - o.x;
      const dz = z - o.z;
      return Math.abs(dx * o.cos + dz * o.sin) < o.l / 2 + m && Math.abs(dz * o.cos - dx * o.sin) < o.d / 2 + m;
    }),
  ground: () => 0.3,
  wet: () => false,
  snowy: () => false,
  ...more,
});

let kit;
beforeAll(async () => {
  kit = await loadPhysics();
});

function trip(city, me, intent, seconds, mover = kit(city)) {
  for (let i = 0; i < 20; i++) mover.stream(me.x, me.z);
  const path = [];
  const said = [];
  for (let t = 0; t < seconds; t += STEP) {
    mover.stream(me.x, me.z);
    const water = steer(me, intent, city, STEP);
    const before = [me.vx, me.vz];
    mover.move(me, 'ride', STEP);
    const hit = settle(me, before);
    for (const word of [water, hit]) if (word) said.push(word);
    path.push({ x: me.x, z: me.z, v: Math.hypot(me.vx, me.vz), lean: me.lean, yaw: me.yaw });
  }
  return { path, said, mover };
}
const fastest = (path) => Math.max(...path.map((p) => p.v));

describe('the bicycle', () => {
  it.each([
    ['head on', 0, wall(60)],
    ['downhill at 14 m/s', 0, wall(60), 14],
    ['at a slant', 0.7, wall(60)],
    ['into a thin wall', 0, wall(60, { d: 0.25 })],
    ['into a turned wall', 0, wall(60, { sin: Math.sin(0.4), cos: Math.cos(0.4) })],
  ])('cannot pass a wall at top speed: %s', (_, yaw, block, vz = 0) => {
    const me = makeRider({ x: 0, y: 0.3, z: vz * 3, yaw, vz, electric: true, charge: 1 });
    const { path } = trip(land([block]), me, { ...free, go: 1, fast: true }, 12);
    expect(fastest(path)).toBeGreaterThan(8.2);
    for (const { x, z } of path)
      expect((z - block.z) * block.cos - (x - block.x) * block.sin).toBeLessThan(-block.d / 2);
  });

  it('drops you for about a second after a head-on hit at full speed, then rides again', () => {
    const me = makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 });
    const { path, said, mover } = trip(land([wall(60)]), me, { ...free, go: 1, fast: true }, 9);
    expect(said).toContain('fell');
    expect(Math.max(...path.map((p) => Math.abs(p.lean)))).toBeGreaterThan(1);
    me.yaw = Math.PI;
    const away = trip(land([wall(60)]), me, { ...free, go: 1 }, 4, mover);
    expect(away.path.at(-1).z).toBeLessThan(path.at(-1).z - 5);
  });

  it('slides off a wall it grazes instead of sticking', () => {
    const me = makeRider({ x: -40, y: 0.3, z: 53, yaw: Math.PI / 2 - 0.35 });
    const { path, said } = trip(land([wall(60)]), me, { ...free, go: 1 }, 8);
    expect(said).not.toContain('fell');
    expect(path.at(-1).x).toBeGreaterThan(-5);
    expect(path.at(-1).v).toBeGreaterThan(4);
  });

  it('coasts, and brakes in less room', () => {
    const roll = (brake) => {
      const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { vz: 7 });
      return trip(land([]), me, { ...free, brake }, 3).path.at(-1).z;
    };
    expect(roll(true)).toBeLessThan(6);
    expect(roll(false)).toBeGreaterThan(14);
  });

  it('leans into a turn, and a cargo bike turns slower', () => {
    const turned = (cargo) => {
      const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { cargo, vz: 5 });
      return trip(land([]), me, { ...free, go: 1, turn: 1 }, 1).path.at(-1);
    };
    expect(turned(false).yaw).toBeGreaterThan(0.6);
    expect(turned(false).lean).toBeLessThan(-0.25);
    expect(turned(true).yaw).toBeLessThan(turned(false).yaw * 0.8);
  });

  const run = (me, seconds, more = {}, city = land([])) =>
    trip(
      city,
      Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), me),
      { ...free, go: 1, fast: true, ...more },
      seconds,
    ).path;

  it('helps an electric bicycle to 32 km/h, quicker from a stop, and a plain one turns quicker', () => {
    const electric = { electric: true, charge: 1 };
    expect(fastest(run(electric, 15)) * 3.6).toBeGreaterThan(30);
    expect(fastest(run(electric, 15)) * 3.6).toBeLessThanOrEqual(32.1);
    expect(run(electric, 2).at(-1).z).toBeGreaterThan(run({}, 2).at(-1).z * 1.2);
    expect(run({ vz: 5 }, 1, { turn: 1 }).at(-1).yaw).toBeGreaterThan(
      run({ ...electric, vz: 5 }, 1, { turn: 1 }).at(-1).yaw * 1.1,
    );
  });

  it('stops helping at 15 km/h in a lane, where a plain bicycle is quicker', () => {
    const lane = { lane: true };
    const legs = fastest(run({ electric: true, charge: 0 }, 15));
    expect(fastest(run({ electric: true, charge: 1, ...lane }, 15))).toBeCloseTo(legs, 1);
    expect(fastest(run(lane, 15))).toBeGreaterThan(legs + 0.5);
  });

  it('empties the battery in about 6 km of hard riding', () => {
    const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { electric: true, charge: 1, vz: 8.8 });
    const { path } = trip(land([]), me, { ...free, go: 1, fast: true }, 60);
    const metres = path.at(-1).z;
    expect(metres / (1 - me.charge)).toBeGreaterThan(5000);
    expect(metres / (1 - me.charge)).toBeLessThan(7000);
  });

  it('skids on snow, only a little', () => {
    const drift = (snow) => {
      const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { vz: 7 });
      trip(land([], { snowy: () => snow }), me, { ...free, go: 1, turn: 1 }, 1);
      return Math.abs(me.vx * Math.cos(me.yaw) - me.vz * Math.sin(me.yaw));
    };
    expect(drift(false)).toBeLessThan(0.7);
    expect(drift(true)).toBeGreaterThan(drift(false) * 2);
    expect(drift(true)).toBeLessThan(4);
  });

  it('stops dead at water', () => {
    const me = makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 });
    const { path, said } = trip(land([], { wet: (_, z) => z > 30 }), me, { ...free, go: 1, fast: true }, 8);
    expect(said).toContain('water');
    expect(Math.max(...path.map((p) => p.z))).toBeLessThan(30);
    expect(path.at(-1).v).toBeLessThan(0.5);
  });
});

describe('on foot', () => {
  const stroll = (city, seconds, mover = kit(city)) => {
    const me = makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 });
    for (let i = 0; i < 40; i++) mover.stream(me.x, me.z);
    mover.move(me, 'walk', STEP);
    for (let t = 0; t < seconds; t += STEP) {
      mover.stream(me.x, me.z);
      walk(me, onward, city, STEP);
      mover.move(me, 'walk', STEP);
    }
    return me;
  };

  it('stops at a wall, climbs a slope and a step', () => {
    expect(stroll(land([wall(5)]), 6).z).toBeLessThan(4);
    const hill = stroll(land([], { ground: (_, z) => 0.3 + Math.max(0, Math.min(2, (z - 3) * 0.4)) }), 6);
    expect(hill.y).toBeGreaterThan(1.8);
    const kerb = stroll(land([wall(5, { height: 0.2, d: 40, z: 25 })]), 6);
    expect(kerb.z).toBeGreaterThan(8);
  });

  it('never gets stuck on the edge of a bridge, wherever it starts and faces', () => {
    const deck = (x, z) => (Math.abs(x + z * 0.6) < 2 ? 0.4 + Math.sin(z / 9) * 0.3 : -3.2);
    const city = land([], { ground: deck });
    const mover = kit(city);
    const stuck = [];
    for (let i = 0; i < 40; i++) mover.stream(0, 0);
    for (let x = -2.4; x <= 2.4; x += 0.2)
      for (let yaw = 0; yaw < 6.2; yaw += 0.5) {
        const me = makeRider({ x, y: 0.3, z: 0, yaw });
        for (let t = 0; t < 1.5; t += STEP) {
          walk(me, { ...onward, facing: yaw, how: 'sprint' }, city, STEP);
          mover.move(me, 'walk', STEP);
        }
        if (Math.hypot(me.x - x, me.z) < 1) stuck.push([x.toFixed(1), yaw, me.y.toFixed(2)].join(' '));
      }
    expect(stuck).toEqual([]);
  });

  it('pushes a crate along', () => {
    const city = land([]);
    const mover = kit(city);
    for (let i = 0; i < 40; i++) mover.stream(0, 0);
    const crate = mover.add({ shape: 'box', size: [0.45, 0.3, 0.35], mass: 4 }, { x: 0, y: 0.5, z: 3 });
    stroll(city, 4, mover);
    expect(crate.at().z).toBeGreaterThan(4);
  });
});

describe('without Rapier', () => {
  it('walls and water still stop you', () => {
    const city = land([wall(60)]);
    const me = makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 });
    const { path } = trip(city, me, { ...free, go: 1, fast: true }, 9, makePlain(city));
    expect(Math.max(...path.map((p) => p.z))).toBeLessThan(59);
    expect(Math.max(...path.map((p) => p.z))).toBeGreaterThan(50);
  });
});

describe('things to bump', () => {
  it('a fast snowball does not pass a thin wall, and a football comes to rest', () => {
    const mover = kit(land([wall(20, { d: 0.2 })]));
    for (let i = 0; i < 40; i++) mover.stream(0, 0);
    const spec = { shape: 'ball', size: [0.06], mass: 0.15 };
    const snowball = mover.add(spec, { x: 0, y: 1.5, z: 12 }, { x: 0, y: 1, z: 50 });
    const ball = mover.add(
      { shape: 'ball', size: [0.11], mass: 0.43, drag: 0.5 },
      { x: 5, y: 1, z: 0 },
      { x: 0, y: 0, z: 3 },
    );
    const me = makeRider({ x: 0, y: 0.3, z: -20, yaw: 0 });
    for (let i = 0; i < 600; i++) {
      mover.move(me, 'sit', STEP);
      expect(snowball.at().z).toBeLessThan(20);
    }
    expect(ball.at().y).toBeCloseTo(0.41, 1);
    expect(ball.speed()).toBeLessThan(0.3);
  });
});
