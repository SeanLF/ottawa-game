import { PERSON_BONES as BONES } from '../../../vendor/slop/pedestrians.js';

const EYES = { day: 15, night: 9 };
const CHEST = BONES.CHEST * 8 + 4;
const GUESS = { day: 2, night: 0 };

export function makeEyes({ folk, city }) {
  function clear(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az);
    for (let t = 1; t < d; t += 1.2)
      if (city.blocked(ax + ((bx - ax) * t) / d, az + ((bz - az) * t) / d, 0)) return false;
    return true;
  }
  return {
    count(me, dark, mine) {
      const when = dark ? 'night' : 'day';
      if (!folk) return GUESS[when];
      const reach = EYES[when];
      let seen = 0;
      for (const { pose, count, max } of folk.crowd.lods) {
        const { array } = pose.value;
        const wide = array.length / max;
        for (let i = 0; i < count; i++) {
          const x = array[i * wide + CHEST];
          const z = array[i * wide + CHEST + 2];
          const d = Math.hypot(x - me.x, z - me.z);
          if (d > reach || d < 0.6 || mine.some((c) => Math.hypot(c.x - x, c.z - z) < 0.6)) continue;
          if (clear(me.x, me.z, x, z)) seen++;
        }
      }
      return seen;
    },
  };
}
