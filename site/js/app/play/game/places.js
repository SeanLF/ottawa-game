import { inPolygons, toRing } from '../../../core/geom.js';
import { lotsNear } from '../../../core/lots.js';

const USES = { shop: [1, 2, 3], food: [2], late: [3, 2], workshop: [4, 5, 1], door: [0, 6, 5] };
const BLOCKS = { square: [2, 3], park: [1] };
const EDGE = 1.2;
const LAWN = 11;
const STEP_OUT = 1.6;
const TRIES = 60;
const COARSE = 48;
const HALF = 32768;
const ALLEY = 1.5;
const BESIDE = 1.2;
const ACROSS = [
  [ALLEY, 0],
  [0, ALLEY],
  [ALLEY * 0.7, ALLEY * 0.7],
  [ALLEY * 0.7, -ALLEY * 0.7],
];
const WIDE = 65536;
const HALF_DECK = { 1: 3.2, 2: 4.4, 3: 2 };
const { hypot, sin, cos, atan2, floor } = Math;
const far = (a, b) => hypot(a.x - b.x, a.z - b.z);

export function makePlaces({ G, B, lots, city, placeName, random }) {
  const water = G.water;
  const boxes = water.map(([ring]) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < ring.length; i += 2) {
      box[0] = Math.min(box[0], ring[i]);
      box[1] = Math.min(box[1], ring[i + 1]);
      box[2] = Math.max(box[2], ring[i]);
      box[3] = Math.max(box[3], ring[i + 1]);
    }
    return box;
  });
  const byKind = new Map();
  const townAt = (x, z) =>
    G.districts.reduce((a, t) => (hypot(t[1] - x, t[2] - z) < hypot(a[1] - x, a[2] - z) ? t : a))[0];
  const stations = G.hubs.map(([name, x, z]) => ({ name, x, z }));

  function crosses(a, b) {
    for (const t of [0.2, 0.35, 0.5, 0.65, 0.8])
      if (inPolygons(water, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true;
    return false;
  }
  function settle(x, z, room = 0.8, reach = 14) {
    for (let r = 0; r < reach; r += 0.7) {
      const at = { x: x + cos(r * 2.4) * r, z: z + sin(r * 2.4) * r };
      if (city.open(at.x, at.z, room)) return at;
    }
    return null;
  }
  function blocksOf(kind) {
    if (!byKind.has(kind)) {
      const found = [];
      for (let i = 0; i < B.n; i++) if (BLOCKS[kind].includes(B.park[i])) found.push([i, ...B.at(i)]);
      byKind.set(kind, found);
    }
    return byKind.get(kind);
  }
  const doorOf = (i) => {
    const out = lots.d[i] / 2 + STEP_OUT;
    return {
      x: lots.x[i] + lots.sin[i] * out,
      z: lots.z[i] - lots.cos[i] * out,
      yaw: atan2(lots.sin[i], -lots.cos[i]),
    };
  };
  function edgeOf(i) {
    const ring = B.ring(i);
    const [mx, mz] = B.at(i);
    let best = null;
    for (let k = 0, j = ring.length - 2; k < ring.length; j = k, k += 2) {
      const length = hypot(ring[k] - ring[j], ring[k + 1] - ring[j + 1]);
      if (length < (best?.length ?? 0)) continue;
      best = { length, x: (ring[k] + ring[j]) / 2, z: (ring[k + 1] + ring[j + 1]) / 2 };
    }
    const to = hypot(mx - best.x, mz - best.z) || 1;
    const at = { x: best.x + ((mx - best.x) / to) * EDGE, z: best.z + ((mz - best.z) / to) * EDGE };
    return { ...at, yaw: atan2(best.x - mx, best.z - mz) };
  }
  function lawnOf(i) {
    const [mx, mz] = B.at(i);
    for (let r = LAWN; r < LAWN * 2.4; r += 2)
      for (let a = 0; a < 6.28; a += 0.52) {
        const at = { x: mx + cos(a) * r, z: mz + sin(a) * r, yaw: a };
        if (B.inside(i, at.x, at.z, 9) && city.open(at.x, at.z, 3)) return at;
      }
    return null;
  }
  function spots(kind, from, reach) {
    if (kind === 'lawn')
      return blocksOf('park')
        .filter(([, x, z]) => hypot(x - from.x, z - from.z) < reach)
        .map(
          ([i]) =>
            () =>
              lawnOf(i),
        );
    if (kind === 'edge')
      return blocksOf('square')
        .filter(([, x, z]) => hypot(x - from.x, z - from.z) < reach)
        .map(
          ([i]) =>
            () =>
              edgeOf(i),
        );
    if (USES[kind])
      return lotsNear(lots, from.x, from.z, reach)
        .filter((i) => USES[kind].includes(lots.use[i]))
        .map((i) => () => doorOf(i));
    if (BLOCKS[kind])
      return blocksOf(kind)
        .filter(([x, z]) => hypot(x - from.x, z - from.z) < reach)
        .map(
          ([x, z]) =>
            () =>
              settle(x, z),
        );
    if (kind === 'bridge')
      return G.bridges.flatMap(([x0, z0, x1, z1]) =>
        [
          [x0, z0, x1, z1],
          [x1, z1, x0, z0],
        ].flatMap(([x, z, ox, oz]) => {
          const length = hypot(x - ox, z - oz) || 1;
          const at = { x: x + ((x - ox) / length) * 6, z: z + ((z - oz) / length) * 6 };
          return far(at, from) < reach ? [() => settle(at.x, at.z)] : [];
        }),
      );
    return stations.filter((s) => far(s, from) < reach).map((s) => () => settle(s.x, s.z));
  }

  function find({ kind, from, to }, near, taken = []) {
    for (const wider of [1, 1.6, 2.6, 5]) {
      const all = spots(kind, near, to * wider);
      for (let k = 0; k < TRIES && all.length; k++) {
        const at = all[floor(random() * all.length)]();
        if (!at) continue;
        const metres = far(at, near);
        if (metres < from / (wider > 2 ? 2 : 1) || metres > to * wider) continue;
        if (taken.some((t) => far(t, at) < Math.min(60, from / 2)) || !city.open(at.x, at.z, 0.4)) continue;
        if (crosses(near, at)) continue;
        return { ...at, name: placeName(at.x, at.z), town: townAt(at.x, at.z), metres };
      }
    }
    return null;
  }

  const bridged = G.bridges.filter((b) => HALF_DECK[b[4]]);
  const wetCells = new Map();
  function wetNear(x, z) {
    const key = `${floor(x / COARSE)},${floor(z / COARSE)}`;
    if (!wetCells.has(key)) {
      const [cx, cz] = [(floor(x / COARSE) + 0.5) * COARSE, (floor(z / COARSE) + 0.5) * COARSE];
      const near = water.filter((rings, i) => {
        const [x0, z0, x1, z1] = boxes[i];
        if (x0 > cx + COARSE || x1 < cx - COARSE || z0 > cz + COARSE || z1 < cz - COARSE) return false;
        return inPolygons([rings], cx, cz) || rings.some((ring) => toRing(ring, cx, cz) < COARSE);
      });
      const decks = near.length
        ? bridged.filter(
            ([ax, az, bx, bz]) => hypot((ax + bx) / 2 - cx, (az + bz) / 2 - cz) < hypot(ax - bx, az - bz) / 2 + COARSE,
          )
        : [];
      wetCells.set(key, { near, decks });
    }
    return wetCells.get(key);
  }
  function onDeck([ax, az, bx, bz, kind], x, z) {
    const [dx, dz] = [bx - ax, bz - az];
    const length = hypot(dx, dz);
    const along = ((x - ax) * dx + (z - az) * dz) / length;
    const side = Math.abs((x - ax) * dz - (z - az) * dx) / length;
    return along > -4 && along < length + 4 && side < HALF_DECK[kind] + 0.6;
  }
  const solid = new Map();
  function wall(x, z) {
    const key = (floor(x) + HALF) * WIDE + floor(z) + HALF;
    let is = solid.get(key);
    if (is === undefined) {
      is = city.blocked(floor(x) + 0.5, floor(z) + 0.5, 0);
      solid.set(key, is);
    }
    return is;
  }
  const tight = (x, z) => ACROSS.some(([dx, dz]) => wall(x + dx, z + dz) && wall(x - dx, z - dz));
  function sees(a, b) {
    const d = far(a, b);
    for (let t = BESIDE; t < d - BESIDE; t += 0.8) {
      const k = t / d;
      if (wall(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return false;
    }
    return true;
  }
  function free(x, z, room = 0.7) {
    if (city.blocked(x, z, room)) return false;
    const { near, decks } = wetNear(x, z);
    return !near.length || !inPolygons(near, x, z) || decks.some((b) => onDeck(b, x, z));
  }

  return {
    free,
    sees,
    tight,
    townAt,
    find,
    stations,
    settle,
    resolve(rules, giver) {
      const places = { giver: { ...giver, metres: 0 } };
      for (const [key, rule] of Object.entries(rules)) {
        if (rule.kind === 'giver') {
          places[key] = { ...giver, metres: 0 };
          continue;
        }
        const near = rule.near ? places[rule.near] : giver;
        const kind = rule.kind === 'next' ? 'square' : rule.kind;
        const at = find({ ...rule, kind }, near, Object.values(places)) ?? find({ ...rule, kind: 'door' }, near);
        if (!at) return null;
        places[key] = at;
      }
      return places;
    },
    stationNear(x, z, reach) {
      const s = stations.reduce((a, b) => (hypot(b.x - x, b.z - z) < hypot(a.x - x, a.z - z) ? b : a));
      return hypot(s.x - x, s.z - z) < reach ? s : null;
    },
  };
}
