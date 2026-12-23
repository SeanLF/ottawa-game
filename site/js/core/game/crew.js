import { toward, turn, within } from '../spring.js';

/** @typedef {{ x: number, z: number }} Spot */
/** @typedef {{ x: number, z: number, vx: number, vz: number, looks: number, aboard?: boolean }} Runner */
/** @typedef {{ x: number, z: number, vx: number, vz: number, looks: number, age: number, reached: boolean }} Trace */
/** @typedef {'calm' | 'chase' | 'search'} Mood */
/** @typedef {'round' | 'chase' | 'cut' | 'search' | 'leave'} Duty */
/**
 * @typedef {{
 *   id: number, x: number, z: number, yaw: number, v: number, lean: number, duty: Duty, sees: boolean,
 *   think: number, wait: number, stuck: number, fresh: boolean, best: number, path: Spot[], goal: Spot | null, sought: Spot | null,
 *   route: Generator<undefined, Spot[] | null> | null,
 * }} Warden
 */
/** @typedef {{ do: 'spotted' | 'lost' | 'quit' | 'cut' | 'caught' | 'came' | 'left', id: number }} News */
/**
 * @typedef {{
 *   clear: (a: Spot, b: Spot) => boolean,
 *   wide: (a: Spot, b: Spot) => boolean,
 *   tight: (x: number, z: number) => boolean,
 *   free: (x: number, z: number, room: number) => boolean,
 *   search: (from: Spot, to: Spot) => Generator<undefined, Spot[] | null>,
 *   random: () => number,
 * }} Ways
 */

const { hypot, sin, cos, atan2, abs, min, max, sqrt, PI } = Math;
const SPEED = [3.4, 6, 6.8, 7.5, 8.1, 8.7];
const CREW = [1, 1, 2, 3, 4, 5];
export const HIDE = [8, 9, 13, 18, 24, 32];
const SIGHT = { day: 52, night: 34 };
const CONE = 1.15;
const HEARS = 6;
const EAR = 80;
const BLINK = 1;
const THINK = 0.12;
const PUSH = 3.4;
const BRAKE = 7;
const GRIP = 9;
const SPIN = 2.8;
const WIDE = 0.3;
const GAIN = 0.4;
const REACH = 2;
const LUNGE = 5;
const FAR = 1e9;
const AT = 11;
const PATIENCE = 40;
const ROUND = 46;
const DROPS_BY = 0.3;
const GRAB = 0.85;
const GONE = 125;
const DUE = { calm: 7, hunt: 2.2 };

const far = (/** @type {Spot} */ a, /** @type {Spot} */ b) => hypot(a.x - b.x, a.z - b.z);

/** @param {Ways} ways */
export function makeCrew({ clear, wide, tight, free, search, random }) {
  /** @type {Warden[]} */
  let crew = [];
  /** @type {Mood} */
  let mood = 'calm';
  /** @type {Trace | null} */
  let trace = null;
  let hid = 0;
  let grip = 0;
  let due = 1;
  let spots = 0;
  let born = 0;
  let twist = 0;

  /**
   * @param {Warden} w
   * @param {Runner} me
   * @param {boolean} dark
   */
  function sees(w, me, dark) {
    const d = far(w, me);
    if (w.duty === 'leave' || d > (dark ? SIGHT.night : SIGHT.day)) return false;
    if (d > HEARS && abs(turn(atan2(me.x - w.x, me.z - w.z) - w.yaw)) > CONE) return false;
    return clear(w, me);
  }

  /** @type {(a: Spot, b: Spot) => boolean} */
  const direct = (a, b) => wide(a, b) || (far(a, b) < LUNGE && clear(a, b) && !tight(b.x, b.z));

  /** @type {(at: Spot, room?: number) => Spot | null} */
  function settle(at, room = 0.9) {
    for (let r = 0; r < 9; r += 1.5) {
      const spot = { x: at.x + cos(r * 2.4) * r, z: at.z + sin(r * 2.4) * r };
      if (free(spot.x, spot.z, room)) return spot;
    }
    return null;
  }

  /** @type {(from: Spot, low: number, high: number) => Spot | null} */
  function somewhere(from, low, high) {
    for (let k = 0; k < 8; k++) {
      const a = random() * 2 * PI;
      const r = low + random() * (high - low);
      const spot = { x: from.x + sin(a) * r, z: from.z + cos(a) * r };
      if (free(spot.x, spot.z, 0.9)) return spot;
    }
    return null;
  }

  /** @type {(w: Warden, me: Spot) => Spot | null} */
  function stroll(w, me) {
    const by = random() < DROPS_BY && somewhere(me, 7, 22);
    if (by) return by;
    const most = max(ROUND, far(w, me) - 8);
    for (let k = 1; k < 12; k++) {
      const a = w.yaw + (random() - 0.5) * k * 0.9;
      const r = 9 + random() * 26;
      const spot = { x: w.x + sin(a) * r, z: w.z + cos(a) * r };
      if (far(spot, me) < most && free(spot.x, spot.z, 0.9) && wide(w, spot)) return spot;
    }
    return somewhere(me, 16, ROUND);
  }

  /** @type {(last: Trace) => Spot | null} */
  function hidingPlace(last) {
    const lead = min(2.2, 14 / max(1, hypot(last.vx, last.vz)));
    for (let k = 0; k < 6; k++) {
      const n = spots++;
      const a = twist + n * 2.4;
      const r = 4 + 7 * sqrt(n);
      const spot = { x: last.x + last.vx * lead + sin(a) * r, z: last.z + last.vz * lead + cos(a) * r };
      if (free(spot.x, spot.z, 0.9)) return spot;
    }
    return null;
  }

  /**
   * @param {Warden} w
   * @param {number} rank
   * @param {Trace} last
   * @returns {Spot | null}
   */
  function ahead(w, rank, last) {
    const v = hypot(last.vx, last.vz);
    if (!rank || v < 1.5) {
      const lead = min(0.9, far(w, last) / 14);
      return { x: last.x + last.vx * lead, z: last.z + last.vz * lead };
    }
    const on = 12 + rank * 9 + v * 2;
    return settle({ x: last.x + (last.vx / v) * on, z: last.z + (last.vz / v) * on }) ?? last;
  }

  /**
   * @param {Warden} w
   * @param {Spot} goal
   */
  function seek(w, goal) {
    w.goal = goal;
    if (direct(w, goal)) {
      if (far(goal, w.path.at(-1) ?? w) > 3) w.best = FAR;
      w.path = [goal];
      w.route = w.sought = null;
      w.fresh = false;
      return;
    }
    if (w.route || (w.sought && far(w.sought, goal) < 7 && w.path.length && w.stuck < 0.6)) return;
    w.sought = goal;
    w.stuck = 0;
    w.route = search(w, goal);
  }

  /** @param {Runner} me */
  function plan(me) {
    const active = crew.filter((w) => w.duty !== 'leave');
    if (mood === 'chase' && trace) {
      const last = trace;
      active.sort((a, b) => far(a, last) - far(b, last));
      active.forEach((w, rank) => {
        w.duty = rank ? 'cut' : 'chase';
        w.wait = 0;
        const goal = ahead(w, rank, last);
        if (goal) seek(w, rank && far(w, goal) < 4 ? last : goal);
      });
      return;
    }
    for (const w of active) {
      const there = !w.goal || far(w, w.goal) < 2.6 || w.stuck > 2;
      if (mood === 'search' && trace) {
        if (w.duty !== 'search') {
          w.duty = 'search';
          seek(w, { x: trace.x, z: trace.z });
        } else if (there && w.wait <= 0) {
          const goal = hidingPlace(trace);
          if (goal) seek(w, goal);
          w.wait = 1.3;
        }
      } else if (w.duty !== 'round' || there) {
        w.duty = 'round';
        const goal = stroll(w, me);
        if (goal) seek(w, goal);
      }
    }
  }

  /**
   * @param {Warden} w
   * @param {number} top
   * @param {number} dt
   */
  function pedal(w, top, dt) {
    while (w.path.length > 1 && far(w, w.path[0]) < 2.4) {
      w.path.shift();
      w.best = FAR;
    }
    const to = w.path[0];
    const left = to ? far(w, to) : 0;
    const off = to && left > 0.4 ? turn(atan2(to.x - w.x, to.z - w.z) - w.yaw) : 0;
    const most = min(SPIN, GRIP / max(1.5, w.v));
    const spin = w.wait > 0 ? sin(w.wait * 4) * 0.9 : within(-most, most, off * 5);
    w.yaw = turn(w.yaw + spin * dt);
    const last = w.path.length < 2;
    const room = last ? max(0, left - (w.duty === 'chase' ? 1.1 : 0.4)) : 99;
    const want = to && w.wait <= 0 ? min(top * max(0.22, cos(min(1.5, abs(off) * 1.1))), sqrt(2 * 4 * room)) : 0;
    w.v = want > w.v ? min(want, w.v + PUSH * dt) : max(want, w.v - BRAKE * dt);
    w.lean += (-atan2(spin * w.v, 9.81) - w.lean) * toward(8, dt);
    const [x, z] = [w.x + sin(w.yaw) * w.v * dt, w.z + cos(w.yaw) * w.v * dt];
    if (free(x, z, WIDE)) Object.assign(w, { x, z });
    else if (free(x, w.z, WIDE)) w.x = x;
    else if (free(w.x, z, WIDE)) w.z = z;
    else {
      w.v *= 0.4;
      w.yaw = turn(w.yaw + (random() < 0.5 ? 0.5 : -0.5));
    }
    if (!to || w.wait > 0 || left < 2.6) w.stuck = 0;
    else if (left < w.best - GAIN) {
      w.best = left;
      w.stuck = 0;
    } else w.stuck += dt;
  }

  /** @param {Runner} me */
  function arrive(me) {
    const hunting = mood !== 'calm';
    const run = hypot(me.vx, me.vz) > 1;
    for (let k = 0; k < 6; k++) {
      const a = hunting && run ? atan2(me.vx, me.vz) + (random() - 0.5) * 2.6 : random() * 2 * PI;
      const r = 44 + random() * 34;
      const at = { x: me.x + sin(a) * r, z: me.z + cos(a) * r };
      if (!free(at.x, at.z, 1) || (r < 74 && clear(at, me))) continue;
      const { x, z } = trace ?? me;
      const goal = { x, z };
      crew.push({
        ...{ id: ++born, ...at, yaw: a + PI, v: hunting ? 4 : 2, lean: 0, duty: 'round', sees: false, fresh: true },
        ...{
          think: random() * THINK,
          wait: 0,
          stuck: 0,
          best: FAR,
          path: [],
          goal,
          sought: goal,
          route: search(at, goal),
        },
      });
      return true;
    }
    return false;
  }

  function apart() {
    for (const a of crew)
      for (const b of crew) {
        const d = far(a, b);
        if (a.id >= b.id || d > 1.5 || !d) continue;
        const by = (1.5 - d) / 2 / d;
        const [x, z] = [(b.x - a.x) * by, (b.z - a.z) * by];
        if (free(b.x + x, b.z + z, WIDE)) Object.assign(b, { x: b.x + x, z: b.z + z });
        if (free(a.x - x, a.z - z, WIDE)) Object.assign(a, { x: a.x - x, z: a.z - z });
      }
  }

  return {
    get crew() {
      return crew;
    },
    get mood() {
      return mood;
    },
    get trace() {
      return trace;
    },
    get grip() {
      return grip;
    },
    /** @param {number} level */
    left: (level) => (mood === 'calm' ? 0 : max(0, 1 - hid / HIDE[level])),
    /**
     * @param {Runner} me
     * @param {boolean} dark
     */
    watched: (me, dark) => crew.some((w) => sees(w, me, dark)),
    /** @param {Runner} at */
    hear(at) {
      if (mood === 'chase' || !crew.some((w) => far(w, at) < EAR)) return false;
      trace = { ...at, vx: 0, vz: 0, age: BLINK, reached: false };
      mood = 'search';
      hid = spots = 0;
      twist = random() * 6;
      return true;
    },
    /** @param {Runner} me */
    start(me) {
      trace = { ...me, age: 0, reached: false };
      mood = 'chase';
      hid = 0;
    },
    calm() {
      mood = 'calm';
      trace = null;
      grip = hid = 0;
    },
    clear() {
      crew = [];
      mood = 'calm';
      trace = null;
      grip = hid = 0;
      due = DUE.calm;
    },
    /**
     * @param {number} dt
     * @param {Runner} me
     * @param {{ level: number, dark: boolean }} state
     */
    update(dt, me, { level, dark }) {
      /** @type {News[]} */
      const news = [];
      let thinks = false;
      for (const w of crew) {
        w.think -= dt;
        w.wait = max(0, w.wait - dt);
        if (w.think > 0) continue;
        w.think = THINK;
        w.sees = sees(w, me, dark);
        thinks = true;
      }
      if (trace) {
        const last = trace;
        const same = last.looks === me.looks;
        const eye = crew.find((w) => w.sees && (same || far(w, me) < HEARS || (mood === 'chase' && last.age < 0.5)));
        if (eye) {
          if (mood !== 'chase') news.push({ do: 'spotted', id: eye.id });
          mood = 'chase';
          trace = { ...me, age: 0, reached: false };
          hid = 0;
        } else {
          last.age += dt;
          if (mood === 'chase' && last.age > BLINK) {
            mood = 'search';
            spots = 0;
            twist = random() * 6;
            news.push({ do: 'lost', id: crew[0]?.id ?? 0 });
          }
          last.reached ||= last.age > PATIENCE || crew.some((w) => w.duty !== 'leave' && far(w, last) < AT);
          if (mood === 'search' && last.reached) hid += dt * (same ? 1 : 3);
          if (hid > HIDE[level]) {
            news.push({ do: 'quit', id: crew[0]?.id ?? 0 });
            mood = 'calm';
            trace = null;
            hid = 0;
          }
        }
      }
      if (thinks) plan(me);
      const route = crew.find((w) => w.route);
      if (route?.route) {
        const { done, value } = route.route.next();
        if (done) {
          route.route = null;
          route.path = value?.slice(1) ?? [];
          route.best = FAR;
          const end = value?.length ?? 0;
          if (value && !direct(value[end - 2], value[end - 1])) route.path.pop();
          if (!route.path.length) route.stuck = 9;
          if (!value && route.fresh) {
            crew = crew.filter((w) => w !== route);
            news.push({ do: 'left', id: route.id });
            due = 0.3;
          }
          route.fresh = false;
        }
      }
      const hunting = mood !== 'calm';
      let held = false;
      for (const w of crew) {
        const d = far(w, me);
        const pull = mood === 'chase' ? within(0.9, 1.14, 0.88 + d / 110) : 1;
        pedal(w, (hunting ? SPEED[max(1, level)] * (trace?.reached ? 0.72 : 1) : SPEED[0]) * pull, dt);
        if (mood === 'chase' && w.sees && d < REACH && !me.aboard) held = true;
      }
      apart();
      const speed = hypot(me.vx, me.vz);
      grip = within(0, 1, grip + (held ? dt / (GRAB * (1 + max(0, speed - 2) * 0.32)) : -dt * 1.5));
      if (grip >= 1) {
        news.push({ do: 'caught', id: crew[0].id });
        grip = 0;
      }
      const wanted = CREW[hunting ? max(1, level) : 0];
      due -= dt;
      const active = crew.filter((w) => w.duty !== 'leave');
      if (active.length < wanted && due < 0 && arrive(me)) {
        news.push({ do: 'came', id: born });
        due = hunting ? DUE.hunt : DUE.calm;
      }
      if (!hunting && active.length > wanted) active[0].duty = 'leave';
      crew = crew.filter((w) => {
        const d = far(w, me);
        if (w.duty === 'leave' && (!w.goal || far(w, w.goal) < 3)) seek(w, somewhere(me, 90, 140) ?? w);
        const off = d > GONE || (w.duty === 'leave' && d > 45 && !clear(w, me));
        if (off) news.push({ do: 'left', id: w.id });
        return !off;
      });
      return news;
    },
  };
}
