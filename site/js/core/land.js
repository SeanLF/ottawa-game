import { alongLocks, byLocks, lockGround, lockWater, onStore, pastRavine } from './locks.js';

/** @typedef {import('./valley.js').Valley} Valley */
/** @typedef {import('./river.js').River} River */
/** @typedef {import('./ledges.js').Rock} Rock */

const LEVEL = -0.02;

/**
 * @param {Valley} valley
 * @param {River} river
 * @param {Pick<Rock, 'at'>} [rock]
 */
export function makeLand(valley, river, rock = { at: () => Number.NaN }) {
  /**
   * @param {number} x
   * @param {number} z
   */
  function heightAt(x, z) {
    const natural = valley.heightAt(x, z);
    if (pastRavine(x, z) < 0) {
      const { t, a } = alongLocks(x, z);
      return lockGround(t, a, natural);
    }
    const top = rock.at(x, z);
    return Number.isNaN(top) ? natural : top;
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
    built: (x, z) => byLocks(x, z, 17) || onStore(x, z),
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
