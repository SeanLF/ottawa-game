import { lineAt } from '../../core/geom.js';
import { makeTimetable, wait } from './timetable.js';

const SPEED = 9;
const CATCH_UP = 1.15;
const BRAKE = 3.4;
const SEES = 24;
const WIDE = 1.25;
const LONG = 4;
const BODY = 0.45;
const NEAR = 90;
const SIDE = 1.8;
const PLATFORM = SIDE + WIDE + 1;
const STILL = 0.4;

const stand = ({ x, z, dx, dz }) => ({ x, y: 3.6, z, yaw: Math.atan2(dx, dz) });

export function makeTrams({ traffic, now, blocked, nameAt, onRing, onStop }) {
  const { lines, fleet, cars, tramPos } = traffic;
  const tables = lines.map((l) => makeTimetable(l.len));
  const runs = new Map();
  for (const tram of fleet) {
    const table = tables[tram.i];
    runs.set(tram, { table, offset: (tram.s / table.lap) * table.cycle, late: 0, rate: 1, v: SPEED, here: null });
  }
  const stops = lines.flatMap((line, l) =>
    tables[l].stops.map(({ d, dir }, i) => {
      const p = lineAt(line, d, {});
      const [dx, dz] = [p.dx * dir, p.dz * dir];
      return { id: `${l} ${i}`, line: l, i, x: p.x - dz * PLATFORM, z: p.z + dx * PLATFORM, yaw: Math.atan2(dx, dz) };
    }),
  );
  const byLine = lines.map((_, l) => stops.filter((s) => s.line === l));
  let near = [];
  let standing = new Map();

  const clock = () => Date.now() / 1000;
  const timeOf = (run) => clock() + run.offset - run.late;
  const carOf = (tram, k) => {
    const p = tramPos(tram, now(), k, {});
    return { tram, x: p.x, z: p.z, dx: p.dx * p.dir, dz: p.dz * p.dir };
  };
  const middle = (tram) => carOf(tram, (cars - 1) / 2);
  const from = ({ x, z, dx, dz }, me) => {
    const px = me.x - x;
    const pz = me.z - z;
    return { along: px * dx + pz * dz, side: px * dz - pz * dx };
  };
  const nameOf = (stop) => {
    stop.name ??= nameAt(stop.x, stop.z);
    return stop.name;
  };
  const ends = (l, i) => {
    const half = byLine[l].length / 2;
    return nameOf(byLine[l][i < half ? half : 0]);
  };
  function put(tram, run) {
    run.here = run.table.at(timeOf(run));
    const { u, v } = run.here;
    const { lap } = run.table;
    run.v = v * run.rate;
    tram.s = (((u - now() * SPEED) % lap) + lap) % lap;
  }

  return {
    update(dt, me) {
      near = [];
      for (const tram of fleet) {
        const run = runs.get(tram);
        put(tram, run);
        const mid = middle(tram);
        if (Math.hypot(mid.x - me.x, mid.z - me.z) > NEAR) {
          run.late = 0;
          run.rate = 1;
          continue;
        }
        const lead = from(carOf(tram, 0), me);
        const inWay =
          me.tram !== tram && lead.along > 0 && lead.along < LONG + SEES && Math.abs(lead.side) < WIDE + 0.9;
        if (inWay && run.rate >= 1 && run.v > 1) onRing(tram);
        const goal = inWay ? 0 : run.late > 0 ? CATCH_UP : 1;
        const step = (dt * (inWay ? BRAKE : 1.6)) / SPEED;
        run.rate = run.rate < goal ? Math.min(goal, run.rate + step) : Math.max(goal, run.rate - step);
        run.late = Math.max(0, run.late + (1 - run.rate) * dt);
        put(tram, run);
        for (let k = 0; k < cars; k++) near.push(carOf(tram, k));
      }
      const before = standing;
      standing = new Map();
      for (const { tram } of near) {
        const { here } = runs.get(tram);
        if (here.stop !== null) standing.set(byLine[tram.i][here.stop].id, tram);
      }
      for (const id of standing.keys()) if (!before.has(id)) onStop(id);
    },
    stops: () => stops.map(({ id, x, z, yaw }) => [x, z, yaw, id]),
    doorAt(id) {
      const tram = standing.get(id);
      const stop = tram && stops.find((s) => s.id === id);
      return stop ? this.door(tram, stop) : null;
    },
    inside: (x, z, r) =>
      near.some((car) => {
        const { along, side } = from(car, { x, z });
        return Math.abs(along) < LONG + r && Math.abs(side) < WIDE + r;
      }),
    fronts: () =>
      fleet
        .filter((tram) => near.some((car) => car.tram === tram))
        .map((tram) => {
          const { x, z, dx, dz } = carOf(tram, 0);
          const { v } = runs.get(tram);
          return { x: x + dx * LONG, z: z + dz * LONG, vx: dx * v, vz: dz * v, r: WIDE };
        }),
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
    seat: (tram) => stand(middle(tram)),
    door(tram, me) {
      const car =
        near.reduce(
          (a, c) =>
            c.tram === tram && (!a || Math.hypot(c.x - me.x, c.z - me.z) < Math.hypot(a.x - me.x, a.z - me.z)) ? c : a,
          null,
        ) ?? middle(tram);
      const side = from(car, me).side < 0 ? -1 : 1;
      return { x: car.x + car.dz * side * WIDE, z: car.z - car.dx * side * WIDE };
    },
    roofNear(x, z, reach) {
      const car = near.reduce(
        (a, c) => (Math.hypot(c.x - x, c.z - z) < (a ? Math.hypot(a.x - x, a.z - z) : reach) ? c : a),
        null,
      );
      return car && stand(car);
    },
    boardable(x, z, reach) {
      let best = null;
      for (const { tram, x: cx, z: cz } of near) {
        const d = Math.hypot(cx - x, cz - z);
        if (runs.get(tram).v < STILL && d < (best?.d ?? reach)) best = { tram, d };
      }
      return best && { tram: best.tram, to: ends(best.tram.i, runs.get(best.tram).here.next) };
    },
    trip(tram) {
      const { here, v } = runs.get(tram);
      const stop = byLine[tram.i][here.next];
      return {
        name: nameOf(stop),
        metres: here.metres,
        stopped: here.stop !== null || v < STILL,
        to: ends(tram.i, here.next),
      };
    },
    stopsNear: (x, z, r) => stops.filter((s) => Math.abs(s.x - x) < r && Math.abs(s.z - z) < r),
    coming(x, z, r) {
      let best = null;
      for (const s of stops) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < (best?.d ?? r)) best = { s, d };
      }
      if (!best) return null;
      const { s, d } = best;
      const waits = [...runs].filter(([tram]) => tram.i === s.line).map(([, run]) => wait(run.table, s.i, timeOf(run)));
      return { metres: d, name: nameOf(s), to: ends(s.line, s.i), seconds: Math.min(...waits), x: s.x, z: s.z };
    },
    fleet,
  };
}
