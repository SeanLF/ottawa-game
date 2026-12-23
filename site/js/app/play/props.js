import { chance } from '../../core/lots.js';

const CELL = 30;
const NEAR = 55;
const GONE = 75;
const MOST = 60;
const DEEP = 6;
const LIFE = { snowball: 4, wet: 10 };

const KINDS = {
  football: { shape: 'ball', size: [0.11], mass: 0.43, bounce: 0.62, rub: 0.6, drag: 0.35 },
  hockey: { shape: 'ball', size: [0.05], mass: 0.07, bounce: 0.5, rub: 0.5, drag: 0.4 },
  crate: { shape: 'box', size: [0.5, 0.32, 0.36], mass: 4, bounce: 0.1, rub: 0.7 },
  bin: { shape: 'cylinder', size: [0.45, 0.27], mass: 11, bounce: 0.1, rub: 0.7 },
  cone: { shape: 'cylinder', size: [0.24, 0.16], mass: 1.6, bounce: 0.2, rub: 0.7 },
  snow: { shape: 'ball', size: [0.2], mass: 1.4, bounce: 0, rub: 1, drag: 1.5 },
  snowball: { shape: 'ball', size: [0.07], mass: 0.18, bounce: 0, rub: 1, drag: 0.05 },
};
const LAY = {
  football: [['football', 0, 0.12, 0]],
  hockey: [
    ['hockey', 0, 0.06, 0],
    ['hockey', 0.5, 0.06, 0.3],
  ],
  crates: [
    ['crate', 0, 0.17, 0],
    ['crate', 0.55, 0.17, 0.05],
    ['crate', 0.25, 0.5, 0.02],
  ],
  bins: [
    ['bin', 0, 0.46, 0],
    ['bin', 0.65, 0.46, 0.05],
  ],
  cones: [
    ['cone', 0, 0.25, 0],
    ['cone', 1.3, 0.25, 0],
    ['cone', 2.6, 0.25, 0],
  ],
  pile: [
    ...[0, 1, 2, 3, 4].map((i) => ['snow', Math.cos(i * 1.257) * 0.34, 0.2, Math.sin(i * 1.257) * 0.34]),
    ['snow', 0, 0.22, 0],
    ['snow', 0.12, 0.5, 0.1],
  ],
};
const SUMMER = ['football', 'hockey', 'crates', 'bins', 'cones'];
const WINTER = ['hockey', 'pile', 'crates', 'pile', 'bins'];
const seedOf = (i, j) => Math.imul(i + 4096, 8191) ^ (j + 4096);

export function makeProps({ mover, city, docksNear }) {
  const all = [];
  const cells = new Set();
  let clock = 0;

  const far = (p, at) => Math.hypot(p.at.x - at.x, p.at.z - at.z);
  function drop(p) {
    p.body.remove();
    all.splice(all.indexOf(p), 1);
  }
  function add(kind, at, v, yaw = 0, cell = null) {
    if (all.length >= MOST) return null;
    const p = { kind, cell, born: clock, body: mover.add(KINDS[kind], at, v, yaw) };
    p.at = p.body.at();
    all.push(p);
    return p;
  }
  function room(me) {
    if (all.length < MOST) return;
    drop(all.reduce((a, b) => (far(b, me) > far(a, me) ? b : a)));
  }
  function lay(name, x, z, yaw, cell) {
    if (all.length + LAY[name].length > MOST - 6) return;
    const y = city.ground(x, z);
    for (const [kind, dx, up, dz] of LAY[name]) {
      const at = {
        x: x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
        y: y + up,
        z: z - Math.sin(yaw) * dx + Math.cos(yaw) * dz,
      };
      add(kind, at, null, yaw, cell);
    }
  }
  const clear = (x, z) => mover.ready(x, z) && city.open(x, z, 1.2);
  function fill(i, j, key, me) {
    const seed = seedOf(i, j);
    const kinds = city.snowy() ? WINTER : SUMMER;
    if (chance(seed, 1) > 0.75) return;
    for (let k = 0; k < 4; k++) {
      const x = (i + chance(seed, 2 + k)) * CELL;
      const z = (j + chance(seed, 12 + k)) * CELL;
      if (!clear(x, z) || Math.hypot(x - me.x, z - me.z) < 4) continue;
      lay(kinds[Math.floor(chance(seed, 22) * kinds.length)], x, z, chance(seed, 23) * 6.28, key);
      return;
    }
  }
  function scatter(me) {
    const wide = Math.ceil(NEAR / CELL);
    const ci = Math.floor(me.x / CELL);
    const cj = Math.floor(me.z / CELL);
    for (const key of cells) {
      const [x, z] = key.split(',').map((v) => (Number(v) + 0.5) * CELL);
      if (Math.hypot(x - me.x, z - me.z) > GONE + CELL && !all.some((p) => p.cell === key)) cells.delete(key);
    }
    for (let i = ci - wide; i <= ci + wide; i++)
      for (let j = cj - wide; j <= cj + wide; j++) {
        const key = `${i},${j}`;
        const x = (i + 0.5) * CELL;
        const z = (j + 0.5) * CELL;
        if (cells.has(key) || Math.hypot(x - me.x, z - me.z) > NEAR || !mover.ready(x, z)) continue;
        cells.add(key);
        fill(i, j, key, me);
        return;
      }
    for (const dock of docksNear(me.x, me.z, NEAR - 10)) {
      const key = `dock ${dock.id}`.replace(',', ' ');
      if (all.some((p) => p.cell === key)) continue;
      const x = dock.x + Math.sin(dock.yaw) * 1.9 + Math.cos(dock.yaw) * 4.4;
      const z = dock.z + Math.cos(dock.yaw) * 1.9 - Math.sin(dock.yaw) * 4.4;
      if (clear(x, z)) lay('football', x, z, 0, key);
      return;
    }
  }

  return {
    all,
    update(dt, me) {
      clock += dt;
      for (const p of [...all]) {
        p.at = p.body.at();
        const age = clock - p.born;
        const { x, y, z } = p.at;
        if (!p.wet && !city.snowy() && y < (city.water(x, z) ?? -1e9)) {
          p.wet = clock;
          p.body.drag(2.5);
        }
        const burst = p.kind === 'snowball' && (age > LIFE.snowball || (age > 0.05 && p.body.speed() < p.speed * 0.5));
        if (burst || y < city.ground(x, z) - DEEP || (p.wet && clock - p.wet > LIFE.wet) || far(p, me) > GONE) drop(p);
      }
      scatter(me);
    },
    ballNear(me, reach) {
      const x = me.x + Math.sin(me.yaw) * 0.5;
      const z = me.z + Math.cos(me.yaw) * 0.5;
      let best = null;
      for (const p of all)
        if ((p.kind === 'football' || p.kind === 'hockey') && far(p, { x, z }) < (best ? far(best, { x, z }) : reach))
          best = p;
      return best;
    },
    launch({ kind, x, y, z, vx, vy, vz }, me, theirs = false) {
      const speed = { x: vx, y: vy, z: vz };
      const mine = kind === 'snowball' ? null : all.find((p) => p.kind === kind && far(p, { x, z }) < 4);
      if (mine) {
        mine.body.kick({ x, y, z }, speed);
        return;
      }
      room(me);
      const p = add(kind, { x, y, z }, speed);
      p.speed = Math.hypot(vx, vy, vz);
      p.theirs = theirs;
    },
    clear() {
      for (const p of [...all]) drop(p);
      cells.clear();
    },
    awake: () => all.filter((p) => p.body.awake()).length,
  };
}
