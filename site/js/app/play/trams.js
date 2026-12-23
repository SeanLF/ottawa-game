import { lineAt } from '../../core/geom.js';
import { eyeOf, freeOf } from '../../core/riders.js';
import { placeIn, RAIL, SIDE, SPEED, within } from '../../core/tramway.js';
import { makeTimetable, wait } from './timetable.js';

const CATCH_UP = 1.15;
const BRAKE = 3.4;
const SEES = 24;
const WIDE = 1.25;
const BODY = 0.45;
const NEAR = 90;
const PLATFORM = SIDE + WIDE + 1;
const STILL = 0.4;
const OPEN = 0.6;
const OUT = 1;
const GLIDE = 0.9;
const GLANCE = 45;
const { sin, cos, abs, atan2, hypot, max, min, PI } = Math;

const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const nearest = (list, x, z, reach = Infinity) =>
  list.reduce((a, b) => (hypot(b.x - x, b.z - z) < (a ? hypot(a.x - x, a.z - z) : reach) ? b : a), null);

export function makeTrams({ traffic, now, blocked, nameAt, onRing, onStop }) {
  const { lines, fleet, spec, passengers } = traffic;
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
      return { id: `${l} ${i}`, line: l, i, x: p.x - dz * PLATFORM, z: p.z + dx * PLATFORM, yaw: atan2(dx, dz) };
    }),
  );
  const byLine = lines.map((_, l) => stops.filter((s) => s.line === l));
  let near = [];
  let leads = [];
  let standing = new Map();

  const clock = () => Date.now() / 1000;
  const timeOf = (run) => clock() + run.offset - run.late;
  const here = (tram) => traffic.at(tram, now());
  const carsOf = (tram) =>
    here(tram).frames.map(({ x, z, yaw, part }) => ({
      ...{ tram, x, z, yaw, dx: sin(yaw), dz: cos(yaw) },
      half: max(...spec.parts[part].ends.map(abs)),
    }));
  const leadOf = (tram, all) => (traffic.poseOf(tram, now()).dir > 0 ? all[0] : all.at(-1));
  const from = ({ x, z, dx, dz }, me) => {
    const px = me.x - x;
    const pz = me.z - z;
    return { along: px * dx + pz * dz, side: px * dz - pz * dx };
  };
  const nameOf = (stop) => {
    stop.name ??= nameAt(stop.x, stop.z);
    return stop.name;
  };
  const ends = (l, i) => lines[l].to[i < byLine[l].length / 2 ? 1 : 0];
  function put(tram, run) {
    run.here = run.table.at(timeOf(run));
    const { u, v, doors } = run.here;
    const { lap } = run.table;
    run.v = v * run.rate;
    tram.s = (((u - now() * SPEED) % lap) + lap) % lap;
    tram.v = run.v;
    tram.doors = doors;
  }
  function doorsOf(tram) {
    const { pose, frames } = here(tram);
    return frames.flatMap((frame, i) => {
      const own = spec.sections[i].turn ? pose.dir : -pose.dir;
      return spec.parts[frame.part].doors.map((z) => {
        const spot = [(own * spec.wide) / 2, spec.floor, z, own * 90];
        return { ...placeIn(frame, spot), i, spot };
      });
    });
  }
  const freeIn = (tram) => {
    const { frames } = here(tram);
    const free = freeOf(passengers.places, passengers.ridersIn(tram));
    return free.map((place) => ({ ...placeIn(frames[place.i], place.at), place }));
  };
  const towards = (place, spot) => {
    const start = [...spot.slice(0, 3), place.at[3] + wrap(spot[3] - place.at[3]), spot[4]];
    return { ...place, eye: eyeOf(place), start, gone: 0 };
  };
  const spotOf = ({ at, eye, start, gone }) => {
    const k = smooth(gone);
    return [...at, eye].map((v, j) => start[j] + (v - start[j]) * k);
  };

  return {
    update(dt, me) {
      near = [];
      leads = [];
      for (const tram of fleet) {
        const run = runs.get(tram);
        put(tram, run);
        const mid = traffic.middle(tram, now());
        if (hypot(mid.x - me.x, mid.z - me.z) > NEAR) {
          run.late = 0;
          run.rate = 1;
          continue;
        }
        const all = carsOf(tram);
        const lead = from(leadOf(tram, all), me);
        const inWay =
          me.tram !== tram && lead.along > 0 && lead.along < all[0].half + SEES && abs(lead.side) < WIDE + 0.9;
        if (inWay && run.rate >= 1 && run.v > 1) onRing(mid);
        const goal = inWay ? 0 : run.late > 0 ? CATCH_UP : 1;
        const step = (dt * (inWay ? BRAKE : 1.6)) / SPEED;
        run.rate = run.rate < goal ? min(goal, run.rate + step) : max(goal, run.rate - step);
        run.late = max(0, run.late + (1 - run.rate) * dt);
        put(tram, run);
        const cars = carsOf(tram);
        near.push(...cars);
        leads.push({ ...leadOf(tram, cars), v: run.v });
      }
      const before = standing;
      standing = new Map();
      for (const { tram } of leads) {
        const { stop } = runs.get(tram).here;
        if (stop !== null && tram.doors > OPEN) standing.set(byLine[tram.i][stop].id, tram);
      }
      for (const [id, tram] of standing) {
        const pole = stops.find((s) => s.id === id);
        if (!before.has(id)) onStop(id, nearest(doorsOf(tram), pole.x, pole.z));
      }
    },
    stops: () => stops.map(({ id, x, z, yaw }) => [x, z, yaw, id]),
    doorAt(id, { x, z }) {
      const tram = standing.get(id);
      return tram ? nearest(doorsOf(tram), x, z) : null;
    },
    inside: (x, z, r) =>
      near.some((car) => {
        const { along, side } = from(car, { x, z });
        return abs(along) < car.half + r && abs(side) < WIDE + r;
      }),
    fronts: () =>
      leads.map(({ x, z, dx, dz, half, v }) => ({
        ...{ x: x + dx * half, z: z + dz * half },
        ...{ vx: dx * v, vz: dz * v, r: WIDE },
      })),
    aside(me) {
      for (const car of near) {
        const { along, side } = from(car, me);
        if (abs(along) > car.half + BODY || abs(side) > WIDE + BODY) continue;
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
    cars: () => near,
    door: (tram, me) => nearest(doorsOf(tram), me.x, me.z),
    board(tram, me) {
      const { i, spot } = nearest(doorsOf(tram), me.x, me.z);
      const free = freeIn(tram).filter(({ place }) => place.how === 'hold');
      const { place } = nearest(
        free.some((f) => f.place.i === i) ? free.filter((f) => f.place.i === i) : free,
        me.x,
        me.z,
      );
      const inner = [spot[0] * 0.6, ...spot.slice(1), eyeOf(place)];
      return towards(place, place.i === i ? inner : [...place.at, eyeOf(place)]);
    },
    swap(tram, { x, z, place }) {
      const how = place.how === 'sit' ? 'hold' : 'sit';
      const next = nearest(
        freeIn(tram).filter((f) => f.place.how === how),
        x,
        z,
      )?.place;
      if (!next) return place;
      const [, y, , turn, eye] = spotOf(place);
      const { frames } = here(tram);
      const at = within(frames[next.i], x, z);
      const twist = ((frames[place.i].yaw - frames[next.i].yaw) * 180) / PI;
      return towards(next, [at.x, y, at.z, turn + twist, eye]);
    },
    seat(tram, place, dt) {
      place.gone = min(1, place.gone + dt / GLIDE);
      const { pose, frames } = here(tram);
      const frame = frames[place.i];
      const spot = spotOf(place);
      const { room } = spec.parts[frame.part];
      const ahead = (spec.sections[place.i].turn ? 180 : 0) + (pose.dir > 0 ? 0 : 180);
      const side = place.how === 'sit' ? 90 * Math.sign(place.at[0]) : ahead;
      const turn = wrap(side - place.at[3]);
      const glance = frame.yaw + ((place.at[3] + Math.sign(turn) * min(GLANCE, abs(turn))) * PI) / 180;
      const cabin = { x: frame.x, y: RAIL, z: frame.z, yaw: frame.yaw, room, glance };
      return { ...placeIn(frame, spot), eye: spot[4] - spot[1], cabin };
    },
    exit(tram, me) {
      const { x, z, yaw } = nearest(doorsOf(tram), me.x, me.z);
      return { x: x + sin(yaw) * OUT, z: z + cos(yaw) * OUT, yaw };
    },
    placeNear(x, z, reach) {
      const car = nearest(near, x, z, reach);
      if (!car) return null;
      const { place, ...at } = nearest(freeIn(car.tram), x, z);
      return { ...at, how: place.how };
    },
    boardable(x, z, reach) {
      const open = [...new Set(near.map(({ tram }) => tram))].filter((tram) => tram.doors > OPEN);
      const door = nearest(
        open.flatMap((tram) => doorsOf(tram).map((d) => ({ ...d, tram }))),
        x,
        z,
        reach,
      );
      return door && { tram: door.tram, to: ends(door.tram.i, runs.get(door.tram).here.next) };
    },
    trip(tram) {
      const { here, v } = runs.get(tram);
      const stop = byLine[tram.i][here.next];
      return {
        name: nameOf(stop),
        metres: here.metres,
        stopped: here.stop !== null || v < STILL,
        open: tram.doors > OPEN,
        to: ends(tram.i, here.next),
      };
    },
    stopsNear: (x, z, r) => stops.filter((s) => abs(s.x - x) < r && abs(s.z - z) < r),
    coming(x, z, r) {
      const s = nearest(stops, x, z, r);
      if (!s) return null;
      const waits = [...runs].filter(([tram]) => tram.i === s.line).map(([, run]) => wait(run.table, s.i, timeOf(run)));
      const metres = hypot(s.x - x, s.z - z);
      return { metres, name: nameOf(s), to: ends(s.line, s.i), seconds: min(...waits), x: s.x, z: s.z };
    },
    fleet,
  };
}
