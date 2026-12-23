import { inRing, toRing } from './geom.js';

/**
 * @param {{ rings: number[][] }[]} landmarks
 * @param {number} reach
 * @returns {(x: number, z: number) => number}
 */
export function footprints(landmarks, reach) {
  const all = landmarks.map(({ rings: [ring] }) => {
    const [xs, zs] = [0, 1].map((k) => ring.filter((_, i) => i % 2 === k));
    return {
      ring,
      box: [Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach],
    };
  });
  return (x, z) => {
    let best = Number.POSITIVE_INFINITY;
    for (const { ring, box } of all) {
      if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) continue;
      best = Math.min(best, inRing(ring, x, z) ? 0 : toRing(ring, x, z));
    }
    return best;
  };
}
