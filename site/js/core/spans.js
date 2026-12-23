const STREET = -0.4;
const STEP = 3;
const MOST = 210;

/**
 * @param {Pick<import('./land.js').Land, 'heightAt'>} land
 * @param {number[]} bridge
 * @returns {number[] | null}
 */
export function reachBanks(land, [x0, z0, x1, z1, kind]) {
  const long = Math.hypot(x1 - x0, z1 - z0) || 1;
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
  /**
   * @param {number} x
   * @param {number} z
   * @param {number} way
   */
  const ashore = (x, z, way) => {
    for (let d = 0; d <= MOST; d += STEP) {
      const at = [x + ux * d * way, z + uz * d * way];
      if (land.heightAt(at[0], at[1]) > STREET) return at;
    }
    return null;
  };
  const from = ashore(x0, z0, -1);
  const to = ashore(x1, z1, 1);
  return from && to && [...from, ...to, kind];
}
