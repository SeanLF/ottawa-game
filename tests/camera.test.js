import { describe, expect, it } from 'vitest';
import { makeCamera, REST } from '../site/js/core/camera.js';
import { rng } from '../site/js/core/geom.js';
import { box, gap, makeSpace, round } from '../site/js/core/space.js';
import { turn } from '../site/js/core/spring.js';

const still = { yaw: 0, pitch: 0, zoom: 1 };
const body = (more) => ({ x: 0, y: 0.3, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0, ...more });
const setUp = (...things) => {
  const space = makeSpace();
  for (const t of things) space.add(t);
  return { space, camera: makeCamera({ clear: space.cast, ground: () => 0.3 }) };
};
const room = (half, thick = 0.4) => [
  box(0, half + thick / 2, 0, half * 2 + 2, thick, 9),
  box(0, -half - thick / 2, 0, half * 2 + 2, thick, 9),
  box(half + thick / 2, 0, Math.PI / 2, half * 2 + 2, thick, 9),
  box(-half - thick / 2, 0, Math.PI / 2, half * 2 + 2, thick, 9),
];

describe('the camera behind the player', () => {
  it('never ends behind a wall, in a room, round a pillar, however you walk and look', () => {
    const half = 4;
    const pillar = box(0.5, 0.8, 0.4, 1.4, 1.4, 9);
    const { space, camera } = setUp(...room(half), pillar);
    const R = rng(3);
    const me = body({ x: -2, z: -2 });
    let nearest = Infinity;
    for (let i = 0; i < 6000; i++) {
      const dt = 1 / 60;
      if (i % 40 === 0) me.yaw += (R() - 0.5) * 2;
      const [vx, vz] = [Math.sin(me.yaw) * 3.3, Math.cos(me.yaw) * 3.3];
      const [x, z] = [me.x + vx * dt, me.z + vz * dt];
      const free = !space.occupied(x, z, 0.31);
      Object.assign(me, free ? { x, z, vx, vz } : { vx: 0, vz: 0 });
      const look = i % 300 < 60 ? { yaw: (R() - 0.5) * 0.2, pitch: (R() - 0.5) * 0.05, zoom: 1 } : still;
      const { at } = camera.update(dt, me, 'foot', look);
      expect(Math.max(Math.abs(at.x), Math.abs(at.z))).toBeLessThan(half);
      nearest = Math.min(nearest, gap(pillar, at.x, at.z));
      const [dx, dy, dz] = [at.x - me.x, at.y - 1.8, at.z - me.z];
      const far = Math.hypot(dx, dy, dz);
      const seen = space.cast(me.x, 1.8, me.z, dx / far, dy / far, dz / far, far, 0);
      expect(seen.wall).toBeGreaterThan(far - 0.35);
    }
    expect(nearest).toBeGreaterThan(0.1);
  });

  it('stays under an awning instead of creeping up to your back', () => {
    const awning = { x: 0, z: -4, r: 2, low: 2.05, high: 2.7 };
    const roof = (x, z) => (Math.hypot(x - awning.x, z - awning.z) < awning.r ? awning : null);
    const camera = makeCamera({ clear: makeSpace().cast, ground: () => 0.3, roof });
    for (let i = 0; i < 120; i++) camera.update(1 / 60, body(), 'foot', still);
    expect(camera.reach).toBeGreaterThan(3.7);
    expect(camera.at.y).toBeLessThan(awning.low - 0.2);
  });

  it('lets the arm out again gently, and gets there within two seconds', () => {
    const { camera } = setUp(box(0, -1.6, 0, 6, 0.4, 9));
    const me = body();
    for (let i = 0; i < 60; i++) camera.update(1 / 60, me, 'foot', still);
    const short = camera.reach;
    expect(short).toBeLessThan(1.6);
    let last = short;
    const steps = [];
    for (let i = 0; i < 120; i++) {
      me.x += 4 / 60;
      me.vx = 4;
      camera.update(1 / 60, me, 'foot', { ...still, yaw: 1e-9 });
      steps.push(camera.reach - last);
      last = camera.reach;
    }
    for (let i = 0; i < 90; i++) camera.update(1 / 60, { ...me, vx: 0 }, 'foot', { ...still, yaw: 1e-9 });
    expect(Math.max(...steps)).toBeLessThan(0.12);
    expect(camera.reach).toBeGreaterThan(3.7);
  });

  it('does not shake against a wall with a ragged edge', () => {
    const teeth = Array.from({ length: 40 }, (_, i) => box(i * 0.5, -2 - (i % 2) * 0.25, 0, 0.5, 0.4, 9));
    const { camera } = setUp(...teeth);
    const me = body({ vx: 2 });
    let turns = 0;
    let was = 0;
    let last = 0;
    for (let i = 0; i < 480; i++) {
      me.x = 1 + i / 30;
      camera.update(1 / 60, me, 'foot', { ...still, yaw: 1e-9 });
      const step = camera.reach - last;
      if (i > 30 && step * was < 0 && Math.abs(step) > 0.02) turns++;
      was = step;
      last = camera.reach;
    }
    expect(turns).toBeLessThan(3);
  });

  it('films the same ride at 30 and at 120 frames a second', () => {
    const film = (fps) => {
      const { camera } = setUp(box(9.8, 12, 0, 6, 6, 9), { ...round(-3, 16, 0.3, 5), thin: true });
      const seen = [];
      for (let i = 1; i <= fps * 6; i++) {
        const t = i / fps;
        const yaw = Math.sin(t * 0.8) * 0.9;
        const v = 6 * Math.min(1, t);
        const x = Math.sin(t * 0.5) * 6;
        const z = 5 * t;
        const look = t > 1 && t <= 1.5 ? { yaw: 1.2 / fps, pitch: 0.3 / fps, zoom: 1 } : still;
        const { at } = camera.update(1 / fps, body({ x, z, yaw, vx: 0, vz: v }), 'bike', look);
        if (i % (fps / 10) === 0) seen.push([at.x, at.y, at.z]);
      }
      return seen;
    };
    const [slow, quick] = [film(30), film(120)];
    slow.forEach((p, i) => {
      expect(Math.hypot(...p.map((v, k) => v - quick[i][k])), `at ${i / 10} s`).toBeLessThan(0.22);
    });
  });

  it('stays where you look, then swings behind you once you have not looked round for two seconds', () => {
    const { camera } = setUp();
    const me = body({ vz: 5 });
    const go = (seconds, look = still) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        me.z += 5 / 60;
        camera.update(1 / 60, me, 'bike', look);
      }
    };
    go(1);
    camera.update(1 / 60, me, 'bike', { ...still, yaw: 1.4 });
    go(REST - 0.1);
    expect(Math.abs(camera.yaw)).toBeGreaterThan(1.35);
    go(2.6);
    expect(Math.abs(camera.yaw)).toBeLessThan(0.1);
  });

  it('turns with a runner without spinning, and leaves someone standing to look around', () => {
    const { camera } = setUp();
    const me = body({ yaw: 0 });
    for (let i = 0; i < 180; i++) camera.update(1 / 60, me, 'foot', { ...still, yaw: i === 0 ? 1 : 0 });
    expect(camera.yaw).toBeCloseTo(1, 1);
    let most = 0;
    for (let i = 0; i < 240; i++) {
      const was = camera.yaw;
      me.x += 3.3 / 60;
      camera.update(1 / 60, { ...me, vx: 3.3 }, 'foot', still);
      most = Math.max(most, Math.abs(turn(camera.yaw - was)) * 60);
    }
    expect(Math.abs(camera.yaw)).toBeLessThan(0.15);
    expect(most).toBeLessThan(1.2);
  });

  it('sees round a corner before you are past it', () => {
    const { camera } = setUp(box(-5, -5, 0, 10, 10, 9));
    const me = body({ x: 0.35, z: -8, yaw: 0, vz: 3.3 });
    let least = 9;
    for (let i = 0; i < 300; i++) {
      const round = me.z > 0.4;
      Object.assign(me, round ? { yaw: -Math.PI / 2, vx: -3.3, vz: 0 } : { vz: 3.3 });
      me.x += me.vx / 60;
      me.z += me.vz / 60;
      camera.update(1 / 60, me, 'foot', still);
      least = Math.min(least, camera.reach);
    }
    expect(least).toBeGreaterThan(1.2);
  });

  it('dips on a landing and shakes on a hit, both gone within a second, neither for people who ask for calm', () => {
    const film = (calm) => {
      const camera = makeCamera({ calm, clear: makeSpace().cast, ground: () => 0.3 });
      const me = body();
      for (let i = 0; i < 300; i++) camera.update(1 / 60, me, 'foot', still);
      const rest = { y: camera.at.y, aim: camera.aim.x };
      camera.dip(4);
      camera.jolt(1);
      const seen = [];
      for (let i = 0; i < 60; i++) {
        camera.update(1 / 60, me, 'foot', still);
        seen.push({ y: camera.at.y - rest.y, aim: camera.aim.x - rest.aim });
      }
      return seen;
    };
    const moved = film(false);
    expect(Math.min(...moved.map((p) => p.y))).toBeLessThan(-0.08);
    expect(Math.max(...moved.map((p) => Math.abs(p.aim)))).toBeGreaterThan(0.1);
    expect(Math.abs(moved.at(-1).y)).toBeLessThan(0.01);
    expect(Math.abs(moved.at(-1).aim)).toBeLessThan(0.02);
    for (const p of film(true)) expect(Math.abs(p.y) + Math.abs(p.aim)).toBeLessThan(0.001);
  });
});

describe('the camera inside a tram', () => {
  const box = [-0.98, 0.98, 0.65, 2.42, -2.5, 2.5];
  const cabin = (t) => ({ x: 40 * Math.sin(t), y: 0.34, z: 40 * Math.cos(t), yaw: t, room: box, glance: t + 0.6 });
  const seated = (t) => {
    const at = cabin(t);
    const [s, c] = [Math.sin(at.yaw), Math.cos(at.yaw)];
    return body({ x: at.x + 0.87 * c + 1.2 * s, y: 1.34, z: at.z + 1.2 * c - 0.87 * s, eye: 0.7, cabin: at });
  };
  const inside = ({ at }, { x, y, z, yaw }) => {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const [dx, dz] = [at.x - x, at.z - z];
    return [dx * c - dz * s, at.y - y, dx * s + dz * c];
  };

  it('stays in the car wherever you look, and moves with it without lag', () => {
    const { camera } = setUp();
    const R = rng(5);
    for (let i = 0; i < 4000; i++) {
      const me = seated(i * 0.004);
      const look = { yaw: (R() - 0.5) * 0.5, pitch: (R() - 0.5) * 0.3, zoom: 0.8 + R() * 0.4 };
      const spot = inside(camera.update(1 / 60, me, 'foot', look), me.cabin);
      spot.forEach((v, k) => {
        expect(v).toBeGreaterThanOrEqual(box[k * 2] - 1e-9);
        expect(v).toBeLessThanOrEqual(box[k * 2 + 1] + 1e-9);
      });
    }
  });

  it('turns with the tram when you do not look round, and starts behind you again on the street', () => {
    const { camera } = setUp();
    camera.update(1 / 60, seated(0), 'foot', still);
    const first = inside(camera, cabin(0));
    for (let i = 1; i <= 100; i++) camera.update(1 / 60, seated(i * 0.01), 'foot', still);
    expect(turn(camera.yaw - 1)).toBeCloseTo(0.6, 6);
    inside(camera, cabin(1)).forEach((v, k) => {
      expect(v).toBeCloseTo(first[k], 3);
    });
    camera.update(1 / 60, body({ x: 38, z: 20, yaw: 2 }), 'foot', still);
    expect(camera.yaw).toBeCloseTo(2, 6);
  });

  it('looks past your shoulder again when you change seats, unless you are looking round', () => {
    const at = cabin(0);
    const other = { ...seated(0), cabin: { ...at, glance: -1.5 } };
    const looks = { left: still, busy: { ...still, yaw: 1e-6 } };
    const after = Object.entries(looks).map(([, look]) => {
      const { camera } = setUp();
      camera.update(1 / 60, seated(0), 'foot', still);
      for (let i = 0; i < 150; i++) camera.update(1 / 60, other, 'foot', look);
      return camera.yaw;
    });
    expect(after[0]).toBeCloseTo(-1.5, 1);
    expect(after[1]).toBeCloseTo(0.6, 1);
  });
});
