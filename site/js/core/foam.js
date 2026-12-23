/** @typedef {ReturnType<typeof import('./falls.js').shapeFall>} Shape */

const PER_DROP = 1.9;
const FAINT = 0.04;

/**
 * @param {Pick<Shape, 'lip' | 'bends'>} fall
 */
export function poolOf({ lip, bends }) {
  const feet = lip.map(({ x, z, nx, nz }, i) => {
    const d = bends[i][bends[i].length - 2].d;
    return [x + nx * d, z + nz * d];
  });
  const [top, foot] = [bends[0][0].y, bends[0][bends[0].length - 1].y];
  const fade = (top - foot) * PER_DROP;
  const reach = -Math.log(FAINT) * fade;
  const way = lip.reduce(([u, v], { nx, nz }) => [u + nx, v + nz], [0, 0]);
  const length = Math.hypot(way[0], way[1]) || 1;
  const xs = feet.map(([x]) => x);
  const zs = feet.map(([, z]) => z);
  return {
    foot,
    way: way.map((v) => v / length),
    box: [Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach],
    /**
     * @param {number} x
     * @param {number} z
     */
    foamAt(x, z) {
      const off = Math.min(...feet.map(([u, v]) => Math.hypot(x - u, z - v)));
      return off > reach ? 0 : Math.exp(-off / fade);
    },
  };
}
