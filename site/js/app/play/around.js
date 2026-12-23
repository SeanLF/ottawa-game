import { box, gap, makeSpace, round } from '../../core/space.js';

const TILE = 48;
const CELL = 8;
const MOST = 9000;
const TRUNK = 0.26;
const STOREY = 3.2;
const DOCK = [6.6, 2];
const FACE = 0.6;
const HEAD = 1.9;
const HANGS = 1.7;

const facesOf = (landmarks) =>
  landmarks.flatMap(({ rings, height }) =>
    rings.flatMap((ring) =>
      Array.from({ length: ring.length / 2 }, (_, i) => {
        const [ax, az] = [ring[i * 2], ring[i * 2 + 1]];
        const [bx, bz] = [ring[(i * 2 + 2) % ring.length], ring[(i * 2 + 3) % ring.length]];
        const long = Math.hypot(bx - ax, bz - az);
        const face = box((ax + bx) / 2, (az + bz) / 2, Math.atan2(az - bz, bx - ax), long + FACE, FACE, height);
        return { ...face, kind: 'face' };
      }),
    ),
  );

export function makeAround({ lots, lotsNear, trees, placed, landmarks, stones, docksNear, stopsNear, cars, ground }) {
  const space = makeSpace(CELL, ground);
  const tiles = new Set();
  const faces = makeSpace(TILE);
  let version = 0;
  for (const face of facesOf(landmarks)) faces.add(face);

  function fill(i, j) {
    const [x0, z0] = [i * TILE, j * TILE];
    const [x, z] = [x0 + TILE / 2, z0 + TILE / 2];
    const mine = (px, pz) => px >= x0 && px < x0 + TILE && pz >= z0 && pz < z0 + TILE;
    for (const k of lotsNear(lots, x, z, TILE / 2)) {
      if (!mine(lots.x[k], lots.z[k])) continue;
      const [l, d] = [lots.l[k] / 2, lots.d[k] / 2];
      const high = Math.max(3, lots.floors[k] * STOREY);
      space.add({
        x: lots.x[k],
        z: lots.z[k],
        r: Math.hypot(l, d),
        l,
        d,
        sin: lots.sin[k],
        cos: lots.cos[k],
        low: 0,
        high,
      });
    }
    for (const cell of trees.userData.cells.values()) {
      if (Math.abs(cell.cx - x) > 250 + TILE || Math.abs(cell.cz - z) > 250 + TILE) continue;
      const a = cell.pair[0].geometry.attributes.aT.array;
      for (let k = 0; k < a.length; k += 4)
        if (mine(a[k], a[k + 1]))
          space.add({ ...round(a[k], a[k + 1], TRUNK * a[k + 2] + 0.04, 5 * a[k + 2]), thin: true, kind: 'tree' });
    }
    for (const from of [placed, faces])
      from.near(x, z, TILE * 0.71, (t) => {
        if (mine(t.x, t.z)) space.add(t);
        return false;
      });
    for (const stone of stones) {
      if (!mine(stone.x, stone.z)) continue;
      const foot = ground(stone.x, stone.z);
      space.add({ ...stone, low: stone.low - foot, high: stone.high - foot });
    }
    for (const dock of docksNear(x, z, TILE * 0.71))
      if (mine(dock.x, dock.z)) space.add({ ...box(dock.x, dock.z, dock.yaw, ...DOCK, 1.1), thin: true, kind: 'dock' });
    for (const s of stopsNear(x, z, TILE * 0.71))
      if (mine(s.x, s.z)) space.add({ ...round(s.x, s.z, 0.16, 3), thin: true, kind: 'stop' });
  }

  return {
    space,
    get version() {
      return version;
    },
    solids(x, z, r) {
      const near = [];
      space.near(x, z, r, (t) => {
        if (t.low < HEAD && t.kind !== 'dock') near.push(t);
        return false;
      });
      return near;
    },
    look(x, z, r, most = 2) {
      if (space.count > MOST) {
        space.clear();
        tiles.clear();
      }
      const near = [];
      for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++)
        for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++)
          if (!tiles.has(`${i},${j}`)) near.push([Math.hypot((i + 0.5) * TILE - x, (j + 0.5) * TILE - z), i, j]);
      near.sort((a, b) => a[0] - b[0]);
      for (const [d, i, j] of near.slice(0, Math.max(most, near.filter(([far]) => far < TILE).length))) {
        if (d > r + TILE) continue;
        tiles.add(`${i},${j}`);
        fill(i, j);
        version++;
      }
    },
    roof(x, z) {
      let over = null;
      space.near(x, z, 0.4, (t) => {
        if (t.low >= HANGS && gap(t, x, z) < 0.4 && t.low < (over?.low ?? Infinity)) over = t;
        return false;
      });
      return over && { low: over.base + over.low, high: over.base + over.high };
    },
    clear(x, y, z, dx, dy, dz, far, r) {
      const free = space.cast(x, y, z, dx, dy, dz, far, r, HANGS);
      const moving = makeSpace(CELL, ground);
      for (const car of cars())
        if (Math.hypot(car.x - x, car.z - z) < far + 6) moving.add(box(car.x, car.z, car.yaw, 2.6, car.half * 2, 3.6));
      if (!moving.count) return free;
      const { wall } = moving.cast(x, y, z, dx, dy, dz, far, r);
      return { wall: Math.min(free.wall, wall), thin: free.thin };
    },
  };
}
