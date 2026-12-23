import { byChamber, FLAT, lowAt, plankAt, STREET, slopeAt } from '../../core/footing.js';
import { bridgeRise, inPolygons, toLine, toRing } from '../../core/geom.js';
import { lockWater } from '../../core/locks.js';
import { lotsNear } from '../../core/lots.js';
import { levelOn } from '../../core/river.js';

const BANK = 0.5;
const UNDER = -4;
const OVER = -2.6;
const LEVEL = 0.45;
const HANGS = -4;
const SEEN = 170;
const MOVED = 40;
const STOREY = 3.2;
const DECK = { 0: 3.2, 1: 3.2, 2: 4.4, 3: 2 };
const TRACK = 6;
const ENDS = 3;
const PATCH = 16;
const BED = 4.5;
const LANE = 7;

function boxOf(ring) {
  const box = [ring[0], ring[1], ring[0], ring[1]];
  for (let i = 0; i < ring.length; i += 2) {
    box[0] = Math.min(box[0], ring[i]);
    box[1] = Math.min(box[1], ring[i + 1]);
    box[2] = Math.max(box[2], ring[i]);
    box[3] = Math.max(box[3], ring[i + 1]);
  }
  return box;
}
const meets = ([x0, z0, x1, z1], x, z, r) => x0 < x + r && x1 > x - r && z0 < z + r && z1 > z - r;
const crossings = (edges, x, z) =>
  edges.reduce((n, [ax, az, bx, bz]) => n + (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx), 0);

function edgesNear(shapes, x, z) {
  const near = [];
  for (const { rings, i, box } of shapes) {
    if (!meets(box, x, z, SEEN)) continue;
    const edges = [];
    for (const ring of rings)
      for (let k = 0, j = ring.length - 2; k < ring.length; j = k, k += 2) {
        const low = Math.min(ring[j + 1], ring[k + 1]);
        const high = Math.max(ring[j + 1], ring[k + 1]);
        if (high < z - SEEN || low > z + SEEN || Math.max(ring[j], ring[k]) < x - SEEN) continue;
        edges.push([ring[j], ring[j + 1], ring[k], ring[k + 1]]);
      }
    if (edges.length) near.push({ i, edges });
  }
  return near;
}

export function makeCity({ G, lots, lines, rim, snowy }) {
  const [waters, lands] = [G.water, G.land].map((all) => all.map((rings, i) => ({ rings, i, box: boxOf(rings[0]) })));
  const patches = new Map();
  let at = null;
  let high = true;
  let [water, dry, bridges, tracks] = [[], [], [], []];

  function look(x, z, y = STREET) {
    const was = high;
    high = y > (high ? UNDER : OVER);
    if (at && Math.hypot(x - at[0], z - at[1]) < MOVED) return high !== was;
    at = [x, z];
    patches.clear();
    [water, dry] = [waters, lands].map((all) => edgesNear(all, x, z));
    bridges = G.bridges.filter((b) => meets(boxOf(b.slice(0, 4)), x, z, SEEN));
    tracks = lines.flatMap(({ p }) => {
      const near = [];
      for (let i = 2; i < p.length; i += 2) {
        const piece = [p[i - 2], p[i - 1], p[i], p[i + 1]];
        if (meets(boxOf(piece), x, z, SEEN)) near.push(piece);
      }
      return near;
    });
    return high !== was;
  }
  function patchAt(x, z) {
    const [i, j] = [Math.floor(x / PATCH), Math.floor(z / PATCH)];
    const key = i * 65536 + j;
    if (!patches.has(key)) patches.set(key, makePatch(i * PATCH, j * PATCH));
    return patches.get(key);
  }
  function makePatch(x0, z0) {
    const [x, z] = [x0 + PATCH / 2, z0 + PATCH / 2];
    const near = (piece, m) => toRing(piece, x, z) < PATCH * Math.SQRT1_2 + m;
    const shapes = (all) =>
      all.flatMap(({ i, edges }) => {
        if (!edges.some((e) => near(e, 0))) return crossings(edges, x, z) % 2 ? [{ i, edges, all: true }] : [];
        const beside = ([ax, az, bx, bz]) =>
          Math.max(ax, bx) > x0 && Math.min(az, bz) < z0 + PATCH && Math.max(az, bz) > z0;
        return [{ i, edges, beside: edges.filter(beside) }];
      });
    return {
      water: shapes(water),
      dry: shapes(dry),
      bridges: bridges.filter((b) => near(b.slice(0, 4), DECK[b[4]] + ENDS)),
      tracks: tracks.filter((piece) => near(piece, TRACK)),
    };
  }
  const inside = (x, z) => (shape) => shape.all || crossings(shape.beside, x, z) % 2;
  const pool = (x, z) => patchAt(x, z).water.find(inside(x, z));
  function deck(x, z) {
    const patch = patchAt(x, z);
    for (const [x0, z0, x1, z1, k] of patch.bridges) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const t = ((x - x0) * dx + (z - z0) * dz) / L / L;
      if (t < -0.02 || t > 1.02 || Math.abs((x - x0) * dz - (z - z0) * dx) / L >= DECK[k]) continue;
      return 0.37 + bridgeRise(L, k) * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
    }
    return patch.tracks.some((piece) => toRing(piece, x, z) < TRACK) ? STREET : 0;
  }
  function footAt(x, z) {
    const low = lowAt(rim, x, z);
    const flat = low > FLAT || (low > HANGS && patchAt(x, z).dry.some(inside(x, z)));
    return flat ? STREET : low;
  }
  const over = (x, z, foot) => (high || foot > UNDER) && deck(x, z);
  function ground(x, z) {
    const foot = footAt(x, z);
    const top = over(x, z, foot);
    if (top) return Math.max(top, foot);
    const sheet = pool(x, z);
    if (!sheet) return foot;
    const level = levelOn(G.levels[sheet.i], x, z);
    if (foot < STREET) return snowy() ? Math.max(level, foot) : foot;
    return snowy()
      ? Math.max(level, STREET - Math.min(...sheet.edges.map((e) => toRing(e, x, z))) * BANK)
      : level - BED;
  }
  const wallNear = (near, x, z, m) =>
    near.some((i) => {
      const dx = x - lots.x[i];
      const dz = z - lots.z[i];
      return (
        Math.abs(dx * lots.cos[i] + dz * lots.sin[i]) < lots.l[i] / 2 + m &&
        Math.abs(dz * lots.cos[i] - dx * lots.sin[i]) < lots.d[i] / 2 + m
      );
    });
  let held = [];
  let heldAt = null;

  return {
    ...{ look, snowy, ground },
    water: (x, z) => lockWater(x, z) ?? (pool(x, z) ? rim.waterAt(x, z) : undefined),
    wet(x, z) {
      if (plankAt(x, z) !== undefined) return false;
      const foot = footAt(x, z);
      if (lockWater(x, z) !== undefined) return foot < STREET;
      return !snowy() && Boolean(pool(x, z)) && !over(x, z, foot) && rim.waterAt(x, z) !== undefined;
    },
    slope: (x, z) => slopeAt(rim, x, z),
    blocked(x, z, m) {
      if (!heldAt || Math.hypot(x - heldAt[0], z - heldAt[1]) > 30) {
        held = lotsNear(lots, x, z, 60);
        heldAt = [x, z];
      }
      return wallNear(held, x, z, m);
    },
    lane(x, z, yaw) {
      const [dx, dz] = [Math.cos(yaw), -Math.sin(yaw)];
      let wide = 0;
      for (const side of [-1, 1])
        for (let d = 0.5; d < LANE && !this.blocked(x + dx * d * side, z + dz * d * side, 0); d += 0.5) wide += 0.5;
      return wide < LANE;
    },
    open: (x, z, m) =>
      slopeAt(rim, x, z) < LEVEL &&
      !byChamber(x, z, 1 + m) &&
      !wallNear(lotsNear(lots, x, z, m + 45), x, z, m) &&
      !inPolygons(
        waters.filter((w) => meets(w.box, x, z, 1)).map((w) => w.rings),
        x,
        z,
      ) &&
      !lines.some((l) => toLine(l, x, z) < 4.2 + m),
    obstaclesNear: (x, z, r) =>
      lotsNear(lots, x, z, r).map((i) => ({
        id: i,
        x: lots.x[i],
        z: lots.z[i],
        l: lots.l[i],
        d: lots.d[i],
        sin: lots.sin[i],
        cos: lots.cos[i],
        height: Math.max(3, lots.floors[i] * STOREY),
      })),
  };
}
