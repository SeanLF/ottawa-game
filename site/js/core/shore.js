import { nearParliament } from './cliffs.js';
import { rng } from './geom.js';
import { APPROACH, alongLocks, pastRavine } from './locks.js';

/** @typedef {import('./river.js').River} River */
/** @typedef {import('./land.js').Land} Land */

const LEVEL = -24;
export const PATH = { off: 6.6, half: 1.8, high: -19.5 };
const EVERY = 3;
const JOIN = 8;
const GREEN = 10;

/**
 * @param {number[]} ring
 * @param {number} x
 * @param {number} z
 */
function toRing(ring, x, z) {
  let best = 1e9;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]];
    if (
      Math.min(ax, bx) > x + 20 ||
      Math.max(ax, bx) < x - 20 ||
      Math.min(az, bz) > z + 20 ||
      Math.max(az, bz) < z - 20
    )
      continue;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/**
 * @param {River} river
 * @param {Land} land
 * @param {(x: number, z: number) => number} away
 */
export function footOfCliff({ sheets }, land, away) {
  /** @type {number[][][]} */
  const paths = [];
  /** @type {number[][]} */
  const rocks = [];
  const R = rng(19);
  for (const { level, rings } of sheets) {
    if (level !== LEVEL) continue;
    for (const ring of rings) {
      /** @type {number[][]} */
      let line = [];
      let rest = 0;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]];
        const l = Math.hypot(bx - ax, bz - az);
        if (l < 0.01 || !(nearParliament(ax, az) || nearParliament(bx, bz))) continue;
        const n = [(bz - az) / l, (ax - bx) / l];
        const side = land.heightAt((ax + bx) / 2 + n[0] * 5, (az + bz) / 2 + n[1] * 5) > LEVEL ? 1 : -1;
        for (; rest < l; rest += EVERY) {
          const [x, z] = [ax + ((bx - ax) * rest) / l, az + ((bz - az) * rest) / l];
          const inside = [x + n[0] * side * 6, z + n[1] * side * 6];
          if (land.kindAt(inside[0], inside[1]) !== 'cliff' && pastRavine(inside[0], inside[1]) > GREEN) continue;
          const { t, a } = alongLocks(x, z);
          if (t < APPROACH + 14 && Math.abs(a) < 12) continue;
          for (let k = 0; k < 2; k++) {
            const out = (R() - 0.35) * 2.6 * side;
            const [u, w] = [x + n[0] * out + R() * 2, z + n[1] * out + R() * 2];
            const size = 0.4 + R() * R() * 1.5;
            if (away(u, w) > 3 + size * 1.5) rocks.push([u, LEVEL + R() * 0.3, w, size, R() * 6]);
          }
          const [px, pz] = [x + n[0] * side * PATH.off, z + n[1] * side * PATH.off];
          const h = land.heightAt(px, pz);
          if (h < LEVEL + 0.4 || h > PATH.high || toRing(ring, px, pz) < PATH.off - 0.5) continue;
          const last = line.at(-1);
          if (last && Math.hypot(last[0] - px, last[1] - pz) > JOIN) {
            if (line.length > 6) paths.push(line);
            line = [];
          }
          line.push([px, pz]);
        }
        rest -= l;
      }
      if (line.length > 6) paths.push(line);
    }
  }
  return { paths, rocks };
}
