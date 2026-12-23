import { chance } from '../../core/lots.js';

const CELL = 45;
const NEAR = 75;
const MOST = 48;
const KINDS = {
  pigeon: { count: 7, spread: 2.6, shy: 4.5, speed: 7, away: 4.5 },
  goose: { count: 5, spread: 3.4, shy: 4, speed: 8, away: 5.5 },
};

export function makeBirds({ city }) {
  const flocks = new Map();
  const all = () => [...flocks.values()].flatMap((f) => f.birds);

  function settle(i, j) {
    const seed = Math.imul(i + 2048, 4093) ^ (j + 2048);
    if (chance(seed, 1) > 0.5) return { birds: [] };
    for (let k = 0; k < 5; k++) {
      const x = (i + chance(seed, 2 + k)) * CELL;
      const z = (j + chance(seed, 12 + k)) * CELL;
      if (!city.open(x, z, 2)) continue;
      const shore = [0, 1, 2, 3, 4, 5].some((a) => city.wet(x + Math.cos(a) * 22, z + Math.sin(a) * 22));
      const kind = shore && !city.snowy() ? 'goose' : 'pigeon';
      const { count, spread } = KINDS[kind];
      const birds = Array.from({ length: count }, (_, n) => {
        const a = chance(seed, 30 + n) * 6.28;
        const d = Math.sqrt(chance(seed, 50 + n)) * spread;
        const at = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
        return {
          kind,
          ...at,
          y: city.ground(at.x, at.z),
          yaw: chance(seed, 70 + n) * 6.28,
          vx: 0,
          vz: 0,
          left: 0,
          fly: 0,
          n,
        };
      });
      return { birds };
    }
    return { birds: [] };
  }

  return {
    all,
    update(dt, me, threats) {
      const wide = Math.ceil(NEAR / CELL);
      const [ci, cj] = [Math.floor(me.x / CELL), Math.floor(me.z / CELL)];
      for (const [key, f] of flocks)
        if (Math.hypot((f.i + 0.5) * CELL - me.x, (f.j + 0.5) * CELL - me.z) > NEAR + CELL) flocks.delete(key);
      let made = false;
      for (let i = ci - wide; i <= ci + wide && !made; i++)
        for (let j = cj - wide; j <= cj + wide && !made; j++) {
          const key = `${i},${j}`;
          if (flocks.has(key) || Math.hypot((i + 0.5) * CELL - me.x, (j + 0.5) * CELL - me.z) > NEAR) continue;
          const flock = settle(i, j);
          if (all().length + flock.birds.length > MOST) continue;
          flocks.set(key, { i, j, ...flock });
          made = true;
        }
      for (const { birds } of flocks.values()) {
        const scare =
          birds.length &&
          threats.find((t) =>
            birds.some((b) => !b.left && Math.hypot(b.x - t.x, b.z - t.z) < KINDS[b.kind].shy && b.y < t.y + 3),
          );
        for (const b of birds) {
          const { speed, away } = KINDS[b.kind];
          if (scare && !b.left) {
            const a = Math.atan2(b.x - scare.x, b.z - scare.z) + (chance(b.n, 3) - 0.5) * 0.9;
            const v = speed * (0.8 + chance(b.n, 4) * 0.4);
            Object.assign(b, { vx: Math.sin(a) * v, vz: Math.cos(a) * v, left: away + chance(b.n, 5), yaw: a });
          }
          const floor = city.ground(b.x, b.z);
          if (b.left) {
            b.left = Math.max(0.001, b.left - dt);
            const up = b.left > 2 ? 3.2 : -2.6;
            b.x += b.vx * dt;
            b.z += b.vz * dt;
            b.y = Math.max(floor, Math.min(floor + 14, b.y + up * dt));
            b.fly = Math.min(1, b.fly + dt * 6);
            if (b.left < 1 && b.y <= floor && !city.blocked(b.x, b.z, 0.4)) b.left = 0;
          } else {
            b.fly = Math.max(0, b.fly - dt * 4);
            b.y += (floor - b.y) * Math.min(1, dt * 8);
            b.yaw += Math.sin(me.clock * 0.7 + b.n * 2) * dt * 0.3;
          }
        }
      }
    },
    clear: () => flocks.clear(),
  };
}
