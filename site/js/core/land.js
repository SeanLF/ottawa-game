import { ledgeAt } from './cliffs.js';
import { alongLocks, byLocks, lockGround, lockWater } from './locks.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./river.js').River} River */

const LEVEL = -0.02;

/**
 * @param {Valley} valley
 * @param {River} river
 */
export function makeLand(valley, river) {
  /**
   * @param {number} x
   * @param {number} z
   */
  function heightAt(x, z) {
    if (!byLocks(x, z)) return ledgeAt(valley, x, z);
    const { t, a } = alongLocks(x, z);
    return lockGround(t, a, valley.heightAt(x, z));
  }
  /**
   * @param {number} x
   * @param {number} z
   */
  function waterAt(x, z) {
    const wet = lockWater(x, z) ?? river.surfaceAt(x, z);
    if (wet === undefined) return undefined;
    const ground = heightAt(x, z);
    return wet > ground || ground > LEVEL ? wet : undefined;
  }
  return {
    ...{ heightAt, waterAt, kindAt: valley.kindAt },
    /**
     * @param {number} x
     * @param {number} z
     */
    built: (x, z) => byLocks(x, z, 17),
    /**
     * @param {number} x
     * @param {number} z
     */
    topAt: (x, z) => waterAt(x, z) ?? heightAt(x, z),
    /**
     * @param {number} x
     * @param {number} z
     */
    bedAt(x, z) {
      const ground = heightAt(x, z);
      const wet = ground > LEVEL ? river.surfaceAt(x, z) : undefined;
      return wet === undefined ? ground : wet - 4.5;
    },
  };
}

/** @typedef {ReturnType<typeof makeLand>} Land */
