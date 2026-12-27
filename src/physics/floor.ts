import type * as Rapier from "@dimforge/rapier3d-compat";
import { type Engine, FLOOR, WALL } from "./groups.ts";
import numbers from "./numbers.json" with { type: "json" };

/** A square of ground: the heights at its corners and inside, column after column from west to east, and the walls that stand there as x, z, x, z. Scene metres. */
export interface Tile {
  i: number;
  j: number;
  heights: Float32Array;
  walls: Float32Array /** The height of the water at the same spots, where there is any in this square, and NaN where it is dry. The ground there is its bed. */;
  water?: Float32Array;
}
const { side, cells, grip, wall, high, near, keeps } = numbers.floor,
  ROW = cells + 1;
export const SIDE = side,
  tileKey = (i: number, j: number): string => `${i},${j}`;
/** Fills in a square from whoever knows the ground, one column of heights at a time, so that nobody has to wait for all of it. */
export const filling = (
  i: number,
  j: number,
  height: (x: number, z: number) => number,
  walls: ArrayLike<number>,
  wet: (x: number, z: number) => number | null = () => null,
): (() => Tile | null) => {
  const heights = new Float32Array(ROW * ROW);
  let c = 0,
    water: Float32Array | undefined;
  return () => {
    for (let r = 0; r < ROW; r += 1) {
      const x = (i + c / cells) * side,
        z = (j + r / cells) * side,
        level = wet(x, z);
      heights[c * ROW + r] = level === null ? height(x, z) : level - numbers.water.deep;
      if (level !== null) (water ??= new Float32Array(ROW * ROW).fill(NaN))[c * ROW + r] = level;
    }
    c += 1;
    return c < ROW ? null : { i, j, heights, walls: Float32Array.from(walls), ...(water && { water }) };
  };
};
export const tileOf = (...from: Parameters<typeof filling>): Tile => {
  const next = filling(...from);
  let tile = next();
  while (!tile) tile = next();
  return tile;
};
/** The squares that somebody can touch soon who is there and moves so, the one under him first. */
export const reached = (x: number, z: number, vx = 0, vz = 0): [number, number][] => {
  const out: [number, number][] = [],
    x1 = Math.max(x, x + vx) + near,
    z1 = Math.max(z, z + vz) + near;
  for (let i = Math.floor((Math.min(x, x + vx) - near) / side); i * side < x1; i += 1)
    for (let j = Math.floor((Math.min(z, z + vz) - near) / side); j * side < z1; j += 1) out.push([i, j]);
  const off = ([i, j]: [number, number]): number => Math.hypot((i + 0.5) * side - x, (j + 0.5) * side - z);
  return out.sort((a, b) => off(a) - off(b));
};
/** The ground and its walls, as far as somebody has told of them. */
export const floors = (R: Engine, world: Rapier.World) => {
  const known = new Map<string, Tile & { body: Rapier.RigidBody }>(),
    wants = new Map<string, [number, number]>();
  return {
    wants,
    put: (tile: Tile): void => {
      const { i, j, heights, walls } = tile,
        key = tileKey(i, j);
      wants.delete(key);
      if (known.has(key)) return;
      const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation((i + 0.5) * side, 0, (j + 0.5) * side)),
        dressed = (d: Rapier.ColliderDesc): Rapier.ColliderDesc => d.setFriction(grip).setCollisionGroups(FLOOR),
        mid = heights[(ROW * ROW - 1) / 2];
      world.createCollider(
        dressed(R.ColliderDesc.heightfield(cells, cells, heights, { x: side, y: 1, z: side })),
        body,
      );
      for (let k = 0; k < walls.length; k += 4) {
        const dx = walls[k + 2] - walls[k],
          dz = walls[k + 3] - walls[k + 1],
          long = Math.hypot(dx, dz),
          half = Math.atan2(-dz, dx) / 2;
        if (long > 0.05)
          world.createCollider(
            dressed(R.ColliderDesc.cuboid(long / 2, high / 2, wall / 2))
              .setCollisionGroups(WALL)
              .setTranslation(
                (walls[k] + walls[k + 2]) / 2 - (i + 0.5) * side,
                mid + high / 2 - 1,
                (walls[k + 1] + walls[k + 3]) / 2 - (j + 0.5) * side,
              )
              .setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }),
            body,
          );
      }
      known.set(key, { ...tile, body });
    },
    /** Asks for what is not known yet round a spot. */
    needs: (x: number, z: number, vx: number, vz: number): void => {
      for (const [i, j] of reached(x, z, vx, vz)) {
        const key = tileKey(i, j);
        if (!known.has(key)) wants.set(key, [i, j]);
      }
    },
    height: (x: number, z: number): number | null => {
      const i = Math.floor(x / side),
        j = Math.floor(z / side),
        t = known.get(tileKey(i, j));
      if (!t) return null;
      const u = (x / side - i) * cells,
        v = (z / side - j) * cells,
        c = Math.min(cells - 1, Math.floor(u)),
        r = Math.min(cells - 1, Math.floor(v)),
        a = u - c,
        b = v - r,
        h = t.heights,
        o = c * ROW + r;
      return (h[o] * (1 - b) + h[o + 1] * b) * (1 - a) + (h[o + ROW] * (1 - b) + h[o + ROW + 1] * b) * a;
    },
    /** The height of the water at a spot, or null where it is dry or nobody has told. */
    water: (x: number, z: number): number | null => {
      const i = Math.floor(x / side),
        j = Math.floor(z / side),
        had = known.get(tileKey(i, j))?.water;
      if (!had) return null;
      const level = had[Math.round((x / side - i) * cells) * ROW + Math.round((z / side - j) * cells)];
      return Number.isNaN(level) ? null : level;
    },
    /** Forgets the ground where nobody is any more. */
    clears: (spots: readonly { x: number; z: number }[]): void => {
      for (const [key, t] of known)
        if (!spots.some((s) => Math.hypot((t.i + 0.5) * side - s.x, (t.j + 0.5) * side - s.z) < keeps)) {
          world.removeRigidBody(t.body);
          known.delete(key);
        }
    },
    size: (): number => known.size,
  };
};
