const SPEED = 9;
const BRAKE = 3.4;
const SEES = 24;
const WIDE = 1.25;
const LONG = 4;
const BODY = 0.45;
const NEAR = 90;

export function makeTrams({ traffic, now, blocked, onRing }) {
  const { fleet, cars, tramPos } = traffic;
  const pace = new Map();
  const late = new Map();
  let near = [];

  const carOf = (tram, k) => {
    const p = tramPos(tram, now(), k, {});
    return { tram, x: p.x, z: p.z, dx: p.dx * p.dir, dz: p.dz * p.dir };
  };
  const from = ({ x, z, dx, dz }, me) => {
    const px = me.x - x;
    const pz = me.z - z;
    return { along: px * dx + pz * dz, side: px * dz - pz * dx };
  };

  return {
    sync() {
      const ahead = (Date.now() / 1000 - now()) * SPEED;
      for (const tram of fleet) {
        const lap = 2 * tram.l.len;
        tram.start ??= tram.s;
        tram.s = (((tram.start + ahead) % lap) + lap) % lap;
      }
      late.clear();
      pace.clear();
    },
    update(dt, me) {
      near = [];
      for (const tram of fleet) {
        const middle = carOf(tram, (cars - 1) / 2);
        if (Math.hypot(middle.x - me.x, middle.z - me.z) > NEAR) {
          if (pace.has(tram)) {
            tram.s += late.get(tram) ?? 0;
            pace.delete(tram);
            late.delete(tram);
          }
          continue;
        }
        const lead = from(carOf(tram, 0), me);
        const inWay =
          me.tram !== tram && lead.along > 0 && lead.along < LONG + SEES && Math.abs(lead.side) < WIDE + 0.9;
        const was = pace.get(tram) ?? SPEED;
        if (inWay && was > SPEED - 0.5) onRing(tram);
        const owed = late.get(tram) ?? 0;
        const goal = inWay ? 0 : owed > 0.1 ? SPEED * 1.15 : SPEED;
        const v = was < goal ? Math.min(goal, was + 1.6 * dt) : Math.max(goal, was - (inWay ? BRAKE : 2) * dt);
        pace.set(tram, v);
        const slip = (SPEED - v) * dt;
        tram.s -= slip;
        late.set(tram, owed + slip);
        for (let k = 0; k < cars; k++) near.push(carOf(tram, k));
      }
    },
    aside(me) {
      for (const car of near) {
        const { along, side } = from(car, me);
        if (Math.abs(along) > LONG + BODY || Math.abs(side) > WIDE + BODY) continue;
        const way = side < 0 ? -1 : 1;
        for (const to of [way, -way]) {
          const by = to * (WIDE + BODY + 0.05) - side;
          const x = me.x + car.dz * by;
          const z = me.z - car.dx * by;
          if (blocked(x, z, 0.3)) continue;
          me.x = x;
          me.z = z;
          me.vx += car.dz * to * 1.5;
          me.vz -= car.dx * to * 1.5;
          return true;
        }
      }
      return false;
    },
    cars: () => near.map(({ x, z, dx, dz }) => ({ x, z, yaw: Math.atan2(dx, dz) })),
    pace: (tram) => pace.get(tram) ?? SPEED,
    nearest(x, z, reach) {
      let best = null;
      for (const car of near) {
        const d = Math.hypot(car.x - x, car.z - z);
        if (d < (best?.d ?? reach)) best = { ...car, d };
      }
      return best;
    },
    seat: (tram) => carOf(tram, (cars - 1) / 2),
  };
}
