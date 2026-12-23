import { byChamber, FLAT, lowAt, plankAt, STREET, slopeAt } from '../../core/footing.js';
import { bridgeRise, inPolygons, toLine, toRing } from '../../core/geom.js';
import { lockWater } from '../../core/locks.js';
import { lotsNear } from '../../core/lots.js';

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

function edgesNear(shapes, x, z) {
  const near = [];
  for (const { rings, box } of shapes) {
    if (!meets(box, x, z, SEEN)) continue;
    const edges = [];
    for (const ring of rings)
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const low = Math.min(ring[j + 1], ring[i + 1]);
        const high = Math.max(ring[j + 1], ring[i + 1]);
        if (high < z - SEEN || low > z + SEEN || Math.max(ring[j], ring[i]) < x - SEEN) continue;
        edges.push([ring[j], ring[j + 1], ring[i], ring[i + 1]]);
      }
    if (edges.length) near.push(edges);
  }
  return near;
}

export function makeCity({ G, lots, lines, rim, snowy }) {
  const [waters, lands] = [G.water, G.land].map((all) => all.map((rings) => ({ rings, box: boxOf(rings[0]) })));
  let at = null;
  let high = true;
  let water = [];
  let dry = [];
  let bridges = [];
  let tracks = [];

  function look(x, z, y = STREET) {
    const was = high;
    high = y > (high ? UNDER : OVER);
    if (at && Math.hypot(x - at[0], z - at[1]) < MOVED) return high !== was;
    at = [x, z];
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
  const crossings = (edges, x, z) =>
    edges.reduce((n, [ax, az, bx, bz]) => n + (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx), 0);
  const deck = (x, z) => {
    for (const [x0, z0, x1, z1, k] of bridges) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      const t = ((x - x0) * dx + (z - z0) * dz) / L / L;
      if (t < -0.02 || t > 1.02 || Math.abs((x - x0) * dz - (z - z0) * dx) / L >= DECK[k]) continue;
      return 0.37 + bridgeRise(L, k) * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
    }
    return 0;
  };
  const onTrack = (x, z, m) => tracks.some((piece) => toRing(piece, x, z) < m);
  const inside = (x, z) => (edges) => crossings(edges, x, z) % 2;
  const pool = (x, z) => water.find(inside(x, z));
  function footAt(x, z) {
    const low = lowAt(rim, x, z);
    const flat = low > FLAT || (low > HANGS && dry.some(inside(x, z)));
    return flat ? STREET : low;
  }
  function decked(x, z, foot) {
    if (!high && foot < UNDER) return 0;
    return deck(x, z) || (onTrack(x, z, TRACK) ? STREET : 0);
  }
  function ice(edges, level, x, z) {
    if (rim.heightAt(x, z) < 0) return level;
    const shore = Math.min(...edges.map((e) => toRing(e, x, z)));
    return Math.max(level, STREET - shore * BANK);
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
    look,
    snowy,
    ground(x, z) {
      const foot = footAt(x, z);
      const over = decked(x, z, foot);
      if (over) return Math.max(over, foot);
      const edges = pool(x, z);
      const level = edges && rim.waterAt(x, z);
      if (level === undefined) return foot;
      return snowy() ? ice(edges, level, x, z) : rim.bedAt(x, z);
    },
    water: (x, z) => lockWater(x, z) ?? (pool(x, z) ? rim.waterAt(x, z) : undefined),
    wet(x, z) {
      if (plankAt(x, z) !== undefined) return false;
      if (lockWater(x, z) !== undefined) return footAt(x, z) < FLAT;
      if (snowy() || !pool(x, z) || decked(x, z, rim.heightAt(x, z))) return false;
      return rim.waterAt(x, z) !== undefined;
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
