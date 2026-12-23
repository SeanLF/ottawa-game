import { chance } from '../../core/lots.js';

const EVERY = 300;
const SLOTS = 8;
const GAP = 0.64;
const HALF = 3.1;
const OUT = 1.7;
const FULL = 0.7;
const CHARGE_SECONDS = 300;
const REACH = 2.4;

const slotsOf = (cargo) =>
  [...Array(SLOTS + (cargo ? 1 : 0)).keys()].map((k) => (k - 3.5) * GAP + (k === SLOTS ? 0.4 : 0));

export function makeDocks({ blocks, open, now }) {
  const middles = new Map();
  const places = new Map();
  const held = new Map();
  for (let i = 0; i < blocks.n; i++) {
    const [x, z] = blocks.at(i);
    const key = `${Math.floor(x / EVERY)},${Math.floor(z / EVERY)}`;
    if (!middles.has(key)) middles.set(key, []);
    middles.get(key).push([i, x, z]);
  }

  function corner(block, mx, mz) {
    const ring = blocks.ring(block);
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const dx = ring[i] - ring[j];
      const dz = ring[i + 1] - ring[j + 1];
      const L = Math.hypot(dx, dz);
      if (L < 16) continue;
      const ux = dx / L;
      const uz = dz / L;
      const out = (mx - ring[j]) * uz - (mz - ring[j + 1]) * ux > 0 ? -1 : 1;
      const x = ring[j] + ux * 7.5 + uz * OUT * out;
      const z = ring[j + 1] + uz * 7.5 - ux * OUT * out;
      if (![-HALF, 0, HALF].every((s) => open(x + ux * s, z + uz * s, 0.8))) continue;
      if (!open(x + uz * out * 2.6, z - ux * out * 2.6, 0.6)) continue;
      return { x, z, yaw: Math.atan2(uz * out, -ux * out) };
    }
    return null;
  }
  function place(i, j) {
    const key = `${i},${j}`;
    if (places.has(key)) return places.get(key);
    const x = (i + 0.5) * EVERY;
    const z = (j + 0.5) * EVERY;
    const near = (middles.get(key) ?? []).sort(
      (a, b) => Math.hypot(a[1] - x, a[2] - z) - Math.hypot(b[1] - x, b[2] - z),
    );
    let dock = null;
    for (const [block, mx, mz] of near.slice(0, 8)) {
      const at = corner(block, mx, mz);
      if (!at) continue;
      dock = { id: key, ...at, cargo: (i + j) % 2 === 0 };
      break;
    }
    places.set(key, dock);
    return dock;
  }
  function docksNear(x, z, r) {
    const found = [];
    for (let i = Math.floor((x - r) / EVERY); i <= Math.floor((x + r) / EVERY); i++)
      for (let j = Math.floor((z - r) / EVERY); j <= Math.floor((z + r) / EVERY); j++) {
        const dock = place(i, j);
        if (dock && Math.hypot(dock.x - x, dock.z - z) < r) found.push(dock);
      }
    return found.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }
  const holds = (dock) => {
    if (!held.has(dock.id)) {
      const seed = Math.abs(Math.round(dock.x * 7 + dock.z * 13));
      held.set(
        dock.id,
        slotsOf(dock.cargo).map((_, k) => {
          const cargo = k === SLOTS;
          if (!cargo && chance(seed, k) >= FULL) return null;
          return { cargo, electric: cargo || k % 2 === 1, charge: 0.5 + chance(seed, 20 + k) / 2, since: 0 };
        }),
      );
    }
    return held.get(dock.id);
  };
  const slotAt = ({ dock, k }) => {
    const s = slotsOf(dock.cargo)[k];
    return { x: dock.x + Math.cos(dock.yaw) * s, z: dock.z - Math.sin(dock.yaw) * s };
  };
  function nearest(x, z, full, only) {
    let best = null;
    for (const dock of docksNear(x, z, 9))
      holds(dock).forEach((bike, k) => {
        if (Boolean(bike) !== full || (only && !only(k))) return;
        const at = slotAt({ dock, k });
        const d = Math.hypot(at.x - x, at.z - z);
        if (d < (best?.d ?? REACH)) best = { dock, k, d, bike };
      });
    return best;
  }
  const charged = ({ charge, since }) => Math.min(1, charge + (now() - since) / CHARGE_SECONDS);

  return {
    docksNear,
    slotAt,
    offer(x, z) {
      const spot = nearest(x, z, true);
      return spot && { ...spot, bike: { ...spot.bike, charge: spot.bike.electric ? charged(spot.bike) : 0 } };
    },
    space: (x, z, cargo) => nearest(x, z, false, (k) => (k === SLOTS) === cargo),
    take({ dock, k }) {
      holds(dock)[k] = null;
    },
    give({ dock, k }, { cargo, electric, charge }) {
      holds(dock)[k] = { cargo, electric, charge, since: now() };
    },
    scout(x, z, r) {
      for (let i = Math.floor((x - r) / EVERY); i <= Math.floor((x + r) / EVERY); i++)
        for (let j = Math.floor((z - r) / EVERY); j <= Math.floor((z + r) / EVERY); j++)
          if (!places.has(`${i},${j}`)) {
            place(i, j);
            return;
          }
    },
    drawn: (x, z, r) =>
      [...places.values()]
        .filter((dock) => dock && Math.hypot(dock.x - x, dock.z - z) < r)
        .map((dock) => ({
          ...dock,
          bikes: holds(dock).flatMap((bike, k) => (bike ? [{ ...bike, ...slotAt({ dock, k }) }] : [])),
        })),
  };
}
