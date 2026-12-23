import { beforeAll, describe, expect, it } from 'vitest';
import { loadPhysics } from '../site/js/app/play/physics.js';
import { makePlain } from '../site/js/app/play/plain.js';
import { hop, makeRider, settle, steer } from '../site/js/app/play/rider.js';
import { jump, land as touchDown, walk } from '../site/js/app/play/walker.js';

const STEP = 1 / 60;
const wall = (z, more) => ({ id: z, x: 0, z, l: 200, d: 2, sin: 0, cos: 1, height: 9, ...more });
const free = { go: 0, turn: 0, fast: false, brake: false };
const onward = { ahead: 1, side: 0, facing: 0, how: 'jog' };
const land = (obstacles, more) => ({
  solids: () =>
    obstacles.map((o) => ({ ...o, l: o.l / 2, d: o.d / 2, r: Math.hypot(o.l, o.d) / 2, low: 0, high: o.height })),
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

  it('slides its back wheel out when you brake into a turn', () => {
    const slip = (brake) => {
      const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { vz: 7.5 });
      const mover = kit(land([]));
      let most = 0;
      for (let i = 0; i < 40; i++) {
        steer(me, { ...free, turn: 1, brake }, land([]), STEP);
        mover.move(me, 'ride', STEP);
        most = Math.max(most, Math.abs(me.vx * Math.cos(me.yaw) - me.vz * Math.sin(me.yaw)));
      }
      return most;
    };
    expect(slip(false)).toBeLessThan(0.8);
    expect(slip(true)).toBeGreaterThan(1.2);
  });

  it('hops over a kerb, higher when quick, and does not turn in the air', () => {
    const leap = (vz) => {
      const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { vz });
      const mover = kit(land([]));
      expect(hop(me)).toBe(true);
      expect(hop(me)).toBe(false);
      let [high, time] = [0, 0];
      while (me.air && time < 2) {
        steer(me, { ...free, go: 1, turn: 1 }, land([]), STEP);
        mover.move(me, 'ride', STEP);
        high = Math.max(high, me.y - 0.3);
        time += STEP;
      }
      return { high, time, yaw: me.yaw };
    };
    const [slow, quick] = [leap(1), leap(8)];
    expect(slow.high).toBeGreaterThan(0.15);
    expect(quick.high).toBeGreaterThan(slow.high + 0.1);
    expect(quick.high).toBeLessThan(0.9);
    expect(quick.time).toBeLessThan(1);
    expect(Math.abs(quick.yaw)).toBeLessThan(0.05);
  });

  it('falls off a ledge as fast as anything falls, and rolls down stairs with its wheels on them', () => {
    const over = (ground) => {
      const city = land([], { ground });
      const me = makeRider({ x: 0, y: ground(0, 0), z: 0, yaw: 0, vz: 6 });
      const mover = kit(city);
      const seen = [];
      for (let i = 0; i < 240; i++) {
        steer(me, { ...free, go: 1 }, city, STEP);
        mover.move(me, 'ride', STEP);
        seen.push({ y: me.y, z: me.z, air: me.air, fell: me.fell ?? 0 });
        me.fell = 0;
      }
      return seen;
    };
    const ledge = over((_, z) => (z < 8 ? 2.3 : 0.3));
    const hit = ledge.find((p) => p.fell);
    expect(hit.fell).toBeGreaterThan(5.8);
    expect(hit.fell).toBeLessThan(6.6);
    expect(hit.z).toBeGreaterThan(10.5);
    expect(ledge.at(-1).y).toBeCloseTo(0.3, 1);
    const stairs = over((_, z) => 4.3 - Math.min(4, Math.max(0, Math.floor((z - 8) / 0.3) * 0.17)));
    expect(stairs.some((p) => p.air)).toBe(false);
    expect(stairs.at(-1).y).toBeCloseTo(0.3, 1);
  });

  it('hits a quay like a wall, and climbs a steep bank', () => {
    const quay = land([], { ground: (_, z) => (z > 30 ? 1.25 : 0.3) });
    const { path, said } = trip(quay, makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { ...free, go: 1 }, 9);
    expect(path.at(-1).z).toBeLessThan(30);
    expect(said).toContain('bump');
    const bank = land([], { ground: (_, z) => 0.3 + Math.max(0, Math.min(3, (z - 20) * 0.3)) });
    expect(
      trip(bank, makeRider({ x: 0, y: 0.3, z: 0, yaw: 0, vz: 8 }), { ...free, go: 1, fast: true }, 9).path.at(-1).z,
    ).toBeGreaterThan(27);
  });

  it('lifts its front wheel while you hold it, and drops it when you let go or brake', () => {
    const me = Object.assign(makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 }), { vz: 4 });
    const hold = (seconds, more) => {
      for (let i = 0; i < seconds / STEP; i++) steer(me, { ...free, go: 1, ...more }, land([]), STEP);
      return me.wheel;
    };
    expect(hold(1, { lift: true })).toBeGreaterThan(0.6);
    expect(hold(0.6, {})).toBeLessThan(0.1);
    hold(1, { lift: true });
    expect(hold(0.4, { lift: true, brake: true })).toBeLessThan(0.2);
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

  it('is stopped by a quay it cannot step onto, and jumps down from it', () => {
    const quay = land([], { ground: (_, z) => (z > 5 ? 1.25 : 0.3) });
    const below = stroll(quay, 4);
    expect([below.z < 5, below.y]).toEqual([true, expect.closeTo(0.3, 1)]);
    const down = stroll(land([], { ground: (_, z) => (z > 5 ? -0.65 : 0.3) }), 4);
    expect([down.z > 8, down.y]).toEqual([true, expect.closeTo(-0.65, 1)]);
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

describe('running', () => {
  const run = (me, how, seconds, more = {}) => {
    const path = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      walk(me, { ...onward, how, ...more }, land([]), STEP);
      me.x += me.vx * STEP;
      me.z += me.vz * STEP;
      path.push({ x: me.x, z: me.z, yaw: me.yaw, v: Math.hypot(me.vx, me.vz) });
    }
    return path;
  };
  const start = () => makeRider({ x: 0, y: 0.3, z: 0, yaw: 0 });

  it('answers the first step after a key, both ways', () => {
    const me = start();
    expect(run(me, 'jog', STEP)[0].v).toBeGreaterThan(0.1);
    const fast = run(me, 'sprint', 2).at(-1).v;
    expect(run(me, 'sprint', STEP, { ahead: 0 })[0].v).toBeLessThan(fast - 0.1);
  });

  it('has weight: a sprint takes about a second to build and two to three metres to stop', () => {
    const me = start();
    const build = run(me, 'sprint', 2).findIndex((p) => p.v > 6) * STEP;
    expect(build).toBeGreaterThan(0.5);
    expect(build).toBeLessThan(1.4);
    const from = me.z;
    expect(run(me, 'sprint', 1.5, { ahead: 0 }).at(-1).v).toBe(0);
    expect(me.z - from).toBeGreaterThan(1.8);
    expect(me.z - from).toBeLessThan(3.2);
  });

  it('brakes before it turns about, and is off the other way within a second', () => {
    const me = start();
    run(me, 'sprint', 2);
    const path = run(me, 'sprint', 1.2, { ahead: -1 });
    const slowest = path.findIndex((p) => p.v < 2.5);
    expect(Math.abs(path[Math.max(0, slowest - 1)].yaw)).toBeLessThan(0.3);
    expect(path.at(-1).v).toBeGreaterThan(2.5);
    expect(Math.abs(path.at(-1).yaw)).toBeGreaterThan(2.8);
  });

  it('jumps higher from a run, comes down on its feet, and says how hard', () => {
    const leap = (vz) => {
      const me = Object.assign(start(), { vz, pace: vz });
      const mover = kit(land([]));
      for (let i = 0; i < 20; i++) mover.stream(0, 0);
      for (let i = 0; i < 5; i++) mover.move(me, 'walk', STEP);
      jump(me);
      let [high, force] = [0, 0];
      for (let i = 0; i < 90 && !force; i++) {
        mover.move(me, 'walk', STEP);
        force = touchDown(me, STEP);
        high = Math.max(high, me.y - 0.3);
      }
      return { high, force, y: me.y };
    };
    const [still, run] = [leap(0), leap(6)];
    expect(still.high).toBeGreaterThan(0.35);
    expect(run.high).toBeGreaterThan(still.high + 0.15);
    expect(run.high).toBeLessThan(1);
    expect(run.y).toBeCloseTo(0.3, 1);
    expect(run.force).toBeGreaterThan(still.force);
  });
});
