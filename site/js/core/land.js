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
  const waterAt = (x, z) => {
    const wet = river.surfaceAt(x, z);
    if (wet === undefined) return undefined;
    const ground = valley.heightAt(x, z);
    return wet > ground || ground > LEVEL ? wet : undefined;
  };
  return {
    heightAt: valley.heightAt,
    kindAt: valley.kindAt,
    waterAt,
    /**
     * @param {number} x
     * @param {number} z
     */
    topAt: (x, z) => waterAt(x, z) ?? valley.heightAt(x, z),
    /**
     * @param {number} x
     * @param {number} z
     */
    bedAt(x, z) {
      const ground = valley.heightAt(x, z);
      const wet = ground > LEVEL ? river.surfaceAt(x, z) : undefined;
      return wet === undefined ? ground : wet - 4.5;
    },
  };
}

/** @typedef {ReturnType<typeof makeLand>} Land */
