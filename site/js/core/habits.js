import { along, beside, ghost, makeLane } from './lanes.js';
import { far, layScene, queueGap, stays, taken } from './scenes.js';
import { toward, turn, within } from './spring.js';
import { makeGrid, meets, steer } from './steer.js';

/** @typedef {import('./scenes.js').Hour} Hour */
/** @typedef {import('./lanes.js').Lane} Lane */
/** @typedef {import('./scenes.js').Kind} Kind */
/** @typedef {import('./scenes.js').Pose} Pose */
/** @typedef {import('./scenes.js').Scene} Scene */
/** @typedef {import('./scenes.js').Slot} Slot */
/** @typedef {import('./scenes.js').Spot} Spot */
/** @typedef {import('./steer.js').Mover} Mover */
/** @typedef {'point' | 'shout' | 'aside' | 'flee' | 'stare'} React */
/** @typedef {'slow' | 'bump' | 'fright' | 'fall' | 'bell' | 'call'} Said */
/** @typedef {{ what: React, x: number, z: number, until: number, vx?: number, vz?: number, next?: Mood }} Mood */
/**
 * @typedef {object} Person
 * @property {string} id
 * @property {number} seed
 * @property {number} beat
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} yaw
 * @property {number} vx
 * @property {number} vz
 * @property {number} r
 * @property {number} pace
 * @property {number} tint
 * @property {boolean} bike
 * @property {boolean} able
 * @property {'walk' | 'go' | 'stay' | 'exit' | 'chat' | 'board' | 'gone'} does
 * @property {Pose} pose
 * @property {'' | 'phone' | 'point' | 'wave'} hand
 * @property {number} gaze
 * @property {number} gazeTo
 * @property {number} glance
 * @property {number} glanceAfter
 * @property {number} lean
 * @property {number} moved
 * @property {number} turned
 * @property {number} shown
 * @property {Lane} lane
 * @property {1 | -1} way
 * @property {number} side
 * @property {number} stuck
 * @property {Scene | null} scene
 * @property {Slot | null} slot
 * @property {number} until
 * @property {Mood | null} mood
 * @property {{ vx: number, vz: number }} wish
 * @property {number | null} face
 */
/** @typedef {Mover & { yaw: number, bike: boolean, down?: number }} Runner */
/**
 * @typedef {object} Around
 * @property {number} t
 * @property {{ x: number, z: number }} at
 * @property {number} reach
 * @property {number} most
 * @property {Runner | null} me
 * @property {import('./steer.js').Blocked} blocked
 * @property {(x: number, z: number) => number | null} ground
 * @property {Hour} hour
 * @property {boolean} winter
 * @property {Mover[]} threats
 * @property {(stop: string, at: { x: number, z: number }) => { x: number, z: number } | null} door
 */

const CLOSE = 60;
const OFTEN = 25;
const AWAKE = 78;
const ASLEEP = 95;
const TENDS = 0.4;
const SCAN = 10;
const HEARS = 16;
const SPEAKS = 1.5;
const BODY = 0.27;
const RIDER = 0.45;
const ELBOW = 0.46;
const SKATES = 2.4;
/** @type {Record<Kind, number>} */
const SIZE = { cafe: 1.7, bench: 2.3, stall: 2.4, table: 3, stage: 0, stop: 0 };
const SEATED = 78;
const STROLL = 62;
/** @type {Record<Kind, number>} */
const JOINS = { cafe: 0.05, bench: 0.05, stall: 0.16, table: 0.05, stage: 0.4, stop: 0.12 };
const { abs, atan2, cos, floor, hypot, max, min, PI, sign, sin } = Math;

export function makeHabits({ random = Math.random } = {}) {
  /** @type {Lane[]} */
  let lanes = [];
  /** @type {ReturnType<typeof makeGrid<{ x: number, z: number, lane: Lane, way: 1 | -1 }>>} */
  const ends = makeGrid(12);
  /** @type {ReturnType<typeof makeGrid<{ id: string, kind: Kind, spot: Spot, base: number, x: number, z: number }>>} */
  const spots = makeGrid(40);
  /** @type {ReturnType<typeof makeGrid<Person>>} */
  const flock = makeGrid(3);
  /** @type {Map<string, Person>} */
  const people = new Map();
  /** @type {Map<string, Scene>} */
  const scenes = new Map();
  /** @type {Set<string>} */
  const away = new Set();
  /** @type {{ who: Person, said: Said }[]} */
  let heard = [];
  /** @type {Around} */
  let w = {
    ...{ t: 0, at: { x: 0, z: 0 }, reach: 0, most: 300, me: null, hour: 'midday', winter: false, threats: [] },
    ...{ blocked: () => false, ground: () => null, door: () => null },
  };
  let now = 0;
  let frame = 0;
  let tended = 0;
  let spoke = -9;
  let count = 0;
  let reach = 0;
  let fill = 1;
  let scanned = { x: 1e9, z: 1e9 };

  /**
   * @param {string} id
   * @param {number} seed
   * @param {Lane} lane
   * @param {Partial<Person>} more
   * @returns {Person}
   */
  function born(id, seed, lane, more) {
    const p = /** @type {Person} */ ({
      ...{ id, seed, lane, x: 0, y: lane.y, z: 0, yaw: 0, vx: 0, vz: 0, r: lane.bike ? RIDER : BODY },
      ...{
        beat: floor(random() * 97),
        pace: lane.v || 1 + random() * 0.5,
        tint: lane.tint,
        bike: lane.bike,
        able: true,
        does: 'walk',
      },
      ...{ pose: 'idle', hand: '', gaze: 0, gazeTo: 0, glance: 0, glanceAfter: now + random() * 4, lean: 0 },
      ...{ moved: 0, turned: 0, shown: 1, way: 1, side: 0, stuck: 0, scene: null, slot: null, until: 0, mood: null },
      ...{ wish: { vx: 0, vz: 0 }, face: null },
      ...more,
    });
    people.set(id, p);
    return p;
  }
  /**
   * @param {{ x: number, z: number }} at
   * @param {number} r
   * @param {number} [most]
   */
  function clearSpot(at, r, most = 2.4) {
    if (!w.blocked(at.x, at.z, r)) return at;
    for (let d = 0.4; d <= most; d += 0.4)
      for (let a = 0; a < 2 * PI; a += PI / 4) {
        const to = { x: at.x + sin(a) * d, z: at.z + cos(a) * d };
        if (!w.blocked(to.x, to.z, r)) return to;
      }
    return null;
  }

  /** @param {Lane} lane */
  function arrive(lane) {
    const at = ghost(lane, w.t);
    const near = w.me ? far(at, w.me) < CLOSE : far(at, w.at) < CLOSE;
    const free = near ? clearSpot(at, BODY) : at;
    if (!free) return;
    const heading = atan2(lane.ux, lane.uz) + (at.way < 0 ? PI : 0);
    const p = born(lane.id, lane.seed, lane, { x: free.x, z: free.z, way: at.way, yaw: heading });
    if (lane.v) {
      p.vx = sin(heading) * lane.v;
      p.vz = cos(heading) * lane.v;
      p.side = beside(lane, p);
      p.hand = !lane.bike && (lane.luck * 7.3) % 1 < 0.1 ? 'phone' : '';
      return;
    }
    p.does = 'chat';
    p.pose = lane.long < 1.2 ? 'talk' : (lane.luck * 5.1) % 1 < 0.6 ? 'phone' : 'idle';
    p.until = now + 60 + random() * 240;
  }

  function scan() {
    /** @type {[number, Lane][]} */
    const near = [];
    for (const lane of lanes) {
      const d = far(ghost(lane, w.t), w.at);
      if (d < w.reach) near.push([d, lane]);
      else away.delete(lane.id);
    }
    near.sort((a, b) => a[0] - b[0]);
    const close = near.findLastIndex(([d]) => d < CLOSE) + 1;
    const share = min(taken('street', w.hour, w.winter), STROLL / max(1, close));
    const room = max(20, w.most - [...people.values()].filter((p) => p.scene).length);
    reach = near.length > room ? near[room][0] : w.reach;
    for (const [d, lane] of near) {
      if (d >= reach) break;
      if (people.has(lane.id) || away.has(lane.id)) continue;
      if (lane.luck > share) away.add(lane.id);
      else arrive(lane);
    }
    scanned = { ...w.at };
  }

  /** @param {Person} p */
  function forget(p) {
    if (p.slot) p.slot.who = null;
    people.delete(p.id);
    if (!p.scene || p.does === 'walk') away.add(p.id);
  }

  /**
   * @param {Scene} scene
   * @param {Slot} slot
   * @param {number} spent
   */
  function fillSlot(scene, slot, spent) {
    const seed = floor(random() * 9000) + random();
    const at = lanes[0] ?? makeLane([scene.x, scene.z, scene.x + 1, scene.z, 0, 0, random(), 0.3], false, '', seed);
    const p = born(`${scene.id} ${count++}`, seed, at, {
      ...{ x: slot.x, z: slot.z, yaw: slot.yaw, does: 'stay', scene, slot, able: true, tint: random() },
      ...{ pose: slot.poses[floor(random() * slot.poses.length)], pace: 1 + random() * 0.5 },
      ...{
        y: slot.seat ? slot.y : (w.ground(slot.x, slot.z) ?? 0.3),
        until: now + stays(scene.kind, random()) * spent,
      },
      bike: false,
      r: BODY,
    });
    slot.who = p.id;
  }

  /** @param {Scene} scene */
  function wake(scene) {
    scenes.set(scene.id, scene);
    const share = taken(scene.kind, w.hour, w.winter);
    const { slots, kind } = scene;
    if (kind === 'stall' || kind === 'stage') {
      if (random() > share) return;
      fillSlot(scene, slots[0], 1);
      const many = kind === 'stall' ? floor(random() * slots.length * fill) : ceilShare(slots.length - 1, share);
      for (let k = 1; k <= min(many, slots.length - 1); k++)
        if (!w.blocked(slots[k].x, slots[k].z, 0.2)) fillSlot(scene, slots[k], random());
        else if (kind === 'stall') break;
      return;
    }
    const busy = kind === 'stop' || random() < share * fill;
    if (!busy) return;
    for (const [k, slot] of slots.entries()) {
      const alone = kind === 'stop' ? share : k ? 0.68 : 1;
      if (random() < alone && (slot.seat || !w.blocked(slot.x, slot.z, 0.2))) fillSlot(scene, slot, random());
    }
  }
  /**
   * @param {number} n
   * @param {number} share
   */
  const ceilShare = (n, share) => Math.ceil(n * share * (0.6 + random() * 0.4));

  /** @param {Scene} scene */
  function sleep(scene) {
    scenes.delete(scene.id);
    for (const slot of scene.slots) {
      const p = slot.who && people.get(slot.who);
      if (p) forget(p);
      slot.who = null;
    }
  }
  function tend() {
    const around = spots.near(w.at.x, w.at.z, AWAKE);
    const due = around.reduce((n, { kind }) => n + SIZE[kind] * taken(kind, w.hour, w.winter), 0);
    fill = min(1, SEATED / max(1, due));
    for (const s of around) if (!scenes.has(s.id)) wake(layScene(s.kind, s.id, s.spot, s.base, random));
    for (const scene of [...scenes.values()]) if (far(scene, w.at) > ASLEEP) sleep(scene);
  }

  /**
   * @param {Person} p
   * @param {Said} said
   * @param {boolean} [always]
   */
  function say(p, said, always = false) {
    if (!always && now - spoke < SPEAKS) return;
    spoke = now;
    heard.push({ who: p, said });
  }

  /**
   * @param {Person} p
   * @param {number} vx
   * @param {number} vz
   * @param {boolean} near
   */
  function head(p, vx, vz, near) {
    if (!near) {
      p.wish.vx = vx;
      p.wish.vz = vz;
      return 0;
    }
    if ((frame + p.beat) % (far(p, w.me ?? w.at) < OFTEN ? 3 : 7)) return 0;
    /** @type {Mover[]} */
    const others = flock.near(p.x, p.z, p.bike ? 7 : 3.4).filter((o) => o !== p);
    if (w.me) others.push(w.me);
    const { turned, ...go } = steer(p, { vx, vz }, others, w.blocked, p.bike);
    p.wish = go;
    return turned;
  }

  /**
   * @param {Person} p
   * @param {number} x
   * @param {number} z
   * @param {number} pace
   * @param {boolean} near
   */
  function headFor(p, x, z, pace, near) {
    const to = atan2(x - p.x, z - p.z);
    const off = turn(to - p.yaw);
    const most = p.bike ? 0.8 : 1.7;
    const yaw = p.yaw + within(-most, most, off);
    const slow = p.bike && abs(off) > 0.8 ? 0.42 : 1;
    return head(p, sin(yaw) * pace * slow, cos(yaw) * pace * slow, near);
  }

  /** @param {Person} p */
  function onward(p) {
    const { lane } = p;
    /**
     * @param {number} r
     * @param {number} least
     */
    const choose = (r, least) => {
      let best = null;
      let most = -Infinity;
      for (const e of ends.near(p.x, p.z, r)) {
        if (e.lane === lane || e.lane.bike !== lane.bike || abs(e.lane.y - lane.y) > 0.6) continue;
        if (e.lane.v > SKATES !== lane.v > SKATES && !lane.bike) continue;
        const same = cos(atan2(e.lane.ux * e.way, e.lane.uz * e.way) - p.yaw);
        if (same < least) continue;
        const score = same * 0.6 + random();
        if (score > most) [best, most] = [e, score];
      }
      return best;
    };
    const next = choose(lane.bike ? 16 : 9, -0.4) ?? (random() < 0.6 ? choose(24, 0.4) : null);
    if (next) {
      p.lane = next.lane;
      p.way = next.way;
    } else p.way = p.way > 0 ? -1 : 1;
    p.side = 0;
  }

  /** @param {Person} p */
  function invite(p) {
    if (!p.able || p.bike || p.lane.v > SKATES) return;
    for (const scene of scenes.values()) {
      if (far(scene, p) > (scene.kind === 'stage' ? 12 : 6.5)) continue;
      const { slots, kind } = scene;
      if (random() > JOINS[kind] * taken(kind, w.hour, w.winter) * fill) continue;
      if ((kind === 'stall' || kind === 'stage') && !slots[0].who) continue;
      const k = kind === 'stall' ? 1 + slots.slice(1).findIndex((s) => !s.who) : slots.findIndex((s) => !s.who);
      const slot = slots[k];
      if (!slot || slot.who || (kind === 'stall' && !k)) continue;
      if (!slot.seat && w.blocked(slot.x, slot.z, 0.2)) continue;
      slot.who = p.id;
      Object.assign(p, { scene, slot, does: 'go', until: now + 16 });
      return;
    }
  }

  /** @param {Person} p */
  function nearestLane(p) {
    let best = null;
    let least = Infinity;
    for (const { lane } of ends.near(p.x, p.z, 45)) {
      if (lane.bike || !lane.v || lane.v > SKATES) continue;
      const s = within(0, lane.long, along(lane, p));
      const d = hypot(lane.ax + lane.ux * s - p.x, lane.az + lane.uz * s - p.z) + random() * 2;
      if (d < least) [best, least] = [lane, d];
    }
    return best;
  }
  /** @param {Person} p */
  function leave(p) {
    if (p.slot) p.slot.who = null;
    p.does = 'exit';
    p.until = now + 2.5;
    p.pose = 'idle';
  }
  /** @param {Person} p */
  function wander(p) {
    const lane = nearestLane(p);
    if (!lane) {
      p.does = 'gone';
      return;
    }
    Object.assign(p, { lane, does: 'walk', scene: null, slot: null, way: random() < 0.5 ? 1 : -1, stuck: 0 });
    p.side = within(-2, 2, beside(lane, p));
  }

  /** @param {Person} p */
  function getOut(p) {
    const to = clearSpot(p, 0.2, 3.2);
    if (to) headFor(p, to.x, to.z, 1, false);
    else p.does = 'gone';
  }
  /** @param {Person} p */
  const isIn = (p) => w.blocked(p.x, p.z, 0.02);

  /** @type {Record<Person['does'], (p: Person, dt: number, near: boolean) => void>} */
  const DOES = {
    walk(p, _, near) {
      if (near && !p.bike && isIn(p)) return getOut(p);
      const { lane } = p;
      const s = along(lane, p);
      if ((p.way > 0 ? lane.long - s : s) < (p.bike ? 3 : 1)) onward(p);
      const to = within(0, p.lane.long, along(p.lane, p) + p.way * (p.bike ? 6 : 2.8));
      const { ax, az, ux, uz } = p.lane;
      const turned = headFor(p, ax + ux * to - uz * p.side, az + uz * to + ux * p.side, p.pace, near);
      if (!near) return;
      if (abs(turned) > 0.5) p.side += (beside(p.lane, p) - p.side) * 0.5;
      p.stuck = hypot(p.wish.vx, p.wish.vz) < 0.1 ? p.stuck + 1 : 0;
      if (p.stuck > 60) {
        p.way = p.way > 0 ? -1 : 1;
        p.side = beside(p.lane, p);
        p.stuck = -120;
      }
      if ((frame + p.beat) % 97 === 0) invite(p);
    },
    go(p, _, near) {
      const slot = /** @type {Slot} */ (p.slot);
      const close = hypot(slot.x - p.x, slot.z - p.z);
      if (now > p.until) return leave(p);
      if (close < 0.22 || (slot.seat && close < 0.75)) {
        p.does = 'stay';
        p.pose = slot.poses[floor(random() * slot.poses.length)];
        p.until = now + stays(/** @type {Scene} */ (p.scene).kind, random());
        return;
      }
      const out = slot.seat && close > 1.1;
      headFor(p, out ? slot.outX : slot.x, out ? slot.outZ : slot.z, min(p.pace, 0.5 + close), near && close > 1);
    },
    stay(p, dt) {
      const scene = /** @type {Scene} */ (p.scene);
      let slot = /** @type {Slot} */ (p.slot);
      if (slot.role === 'queue') {
        const k = scene.slots.indexOf(slot);
        const gap = queueGap(scene.slots, k);
        if (gap < k) {
          slot.who = null;
          slot = scene.slots[gap];
          slot.who = p.id;
          p.slot = slot;
        }
        if (gap > 1) p.until = max(p.until, now + 6);
      }
      if (slot.role === 'crowd' && !scene.slots[0].who) p.until = min(p.until, now + random() * 3);
      const k = toward(slot.seat ? 6 : 3, dt);
      const [dx, dz] = [(slot.x - p.x) * k, (slot.z - p.z) * k];
      p.wish.vx = dx / dt;
      p.wish.vz = dz / dt;
      p.face = slot.yaw;
      if (slot.role === 'keeper' || slot.role === 'player' || now < p.until) return;
      leave(p);
    },
    exit(p, _, near) {
      const slot = /** @type {Slot} */ (p.slot);
      const out = !isIn(p) && (now > p.until || hypot(slot.outX - p.x, slot.outZ - p.z) < 0.3);
      if (out || now > p.until + 3) return wander(p);
      headFor(p, slot.outX, slot.outZ, 0.9, false);
      if (near && !slot.seat && far(p, slot) > 0.6) wander(p);
    },
    chat(p, _, near) {
      p.wish.vx = p.wish.vz = 0;
      p.face = atan2(p.lane.ux, p.lane.uz);
      if (!w.me || (now < p.until && !(near && w.blocked(p.x, p.z, 0.1)))) return;
      const lane = nearestLane(p);
      if (lane) Object.assign(p, { lane, does: 'walk', pose: 'idle', side: beside(lane, p) });
      else p.until = now + 60;
    },
    board(p) {
      const slot = /** @type {Slot} */ (p.slot);
      const door = w.door(/** @type {Scene} */ (p.scene).id, p);
      if (!door) {
        p.does = 'stay';
        return;
      }
      headFor(p, door.x, door.z, 1.6, false);
      if (hypot(door.x - p.x, door.z - p.z) > 0.6) return;
      slot.who = null;
      p.does = 'gone';
    },
    gone(p) {
      p.wish.vx = p.wish.vz = 0;
    },
  };

  /** @type {Record<React, (p: Person, mood: Mood, near: boolean) => void>} */
  const MOODS = {
    aside(p, { vx = 0, vz = 0 }) {
      p.wish.vx = vx;
      p.wish.vz = vz;
      p.face = p.yaw;
    },
    flee(p, { x, z }, near) {
      const d = hypot(p.x - x, p.z - z) || 1;
      head(p, ((p.x - x) / d) * 4, ((p.z - z) / d) * 4, near);
    },
    stare(p, { x, z }) {
      p.wish.vx = p.wish.vz = 0;
      p.face = atan2(x - p.x, z - p.z);
    },
    point(p, mood, near) {
      MOODS.stare(p, mood, near);
      p.hand = 'point';
    },
    shout(p, mood, near) {
      MOODS.stare(p, mood, near);
    },
  };

  /**
   * @param {Person} p
   * @param {Mover} o
   * @param {number} room
   * @returns {boolean}
   */
  function dodge(p, o, room) {
    const speed = hypot(o.vx, o.vz);
    if (speed < 1.2 || p.mood?.what === 'aside' || p.mood?.what === 'flee') return false;
    const [dx, dz] = [o.x - p.x, o.z - p.z];
    const t = meets(dx, dz, p.vx - o.vx, p.vz - o.vz, room);
    if (t > 1.15) return false;
    const [ux, uz] = [o.vx / speed, o.vz / speed];
    const off = dz * ux - dx * uz;
    for (const way of [sign(-off) || 1, -(sign(-off) || 1)]) {
      const [sx, sz] = [-uz * way, ux * way];
      if (w.blocked(p.x + sx * 0.6, p.z + sz * 0.6, 0.2)) continue;
      const quick = within(1.6, 3.4, (room + 0.1 - abs(off)) / max(0.25, t));
      const mood = { what: /** @type {React} */ ('aside'), x: o.x, z: o.z, vx: sx * quick, vz: sz * quick };
      p.mood = { ...mood, until: now + 0.32 + (1 - quick / 3.4) * 0.3, next: undefined };
      return true;
    }
    return false;
  }

  /**
   * @param {Person} p
   * @param {Runner} me
   */
  function notice(p, me) {
    const [dx, dz] = [me.x - p.x, me.z - p.z];
    const d = hypot(dx, dz);
    const speed = hypot(me.vx, me.vz);
    const seated = p.slot?.seat && p.does === 'stay';
    if (!seated && !p.bike && dodge(p, me, me.bike ? 0.85 : 0.52)) {
      p.glance = now + 1.6;
      if (speed > 4 && random() < 0.75) say(p, 'slow');
    }
    if (d < ELBOW && !p.bike && !seated) {
      p.x -= (dx / (d || 1)) * (ELBOW - d);
      p.z -= (dz / (d || 1)) * (ELBOW - d);
      if (speed > 1.5) say(p, 'bump');
      p.glance = now + 1.4;
    }
    if (p.bike && speed < 2 && meets(dx, dz, p.vx - me.vx, p.vz - me.vz, 0.9) < 1.3) say(p, 'bell');
    if (d > 9) return;
    if (now > p.glanceAfter) {
      p.glance = now + 0.8 + random() * 1.7;
      p.glanceAfter = now + 4 + random() * 10;
    }
    if (now > p.glance) return;
    const to = turn(atan2(dx, dz) - p.yaw);
    p.gazeTo = abs(to) < 2.1 ? within(-1.25, 1.25, to) : 0;
  }

  /**
   * @param {Person} p
   * @param {number} dt
   * @param {boolean} near
   */
  function move(p, dt, near) {
    const k = toward(p.bike ? 2.6 : p.mood?.what === 'aside' ? 16 : 7, dt);
    p.vx += (p.wish.vx - p.vx) * k;
    p.vz += (p.wish.vz - p.vz) * k;
    const free = !near || p.does === 'stay' || p.does === 'go' || p.does === 'exit' || p.does === 'board';
    const [x, z] = [p.x + p.vx * dt, p.z + p.vz * dt];
    const stands = !free && w.blocked(p.x, p.z, 0.16);
    if (free || stands || !w.blocked(x, z, 0.16)) [p.x, p.z] = [x, z];
    else if (!w.blocked(x, p.z, 0.16)) p.x = x;
    else if (!w.blocked(p.x, z, 0.16)) p.z = z;
    else p.vx = p.vz = 0;
    if (near && !free)
      for (const o of flock.near(p.x, p.z, ELBOW)) {
        if (o === p || o.does === 'gone') continue;
        const d = hypot(p.x - o.x, p.z - o.z) || 0.01;
        const by = (ELBOW - d) * (o.does === 'walk' ? 0.5 : 0.9);
        if (by <= 0) continue;
        const to = [p.x + ((p.x - o.x) / d) * by, p.z + ((p.z - o.z) / d) * by];
        if (!w.blocked(to[0], to[1], 0.16)) [p.x, p.z] = to;
      }
    const speed = hypot(p.vx, p.vz);
    const to = p.face ?? (speed > 0.2 ? atan2(p.vx, p.vz) : p.yaw);
    const rate = (p.bike ? 2 : 5) * dt;
    const by = within(-rate, rate, turn(to - p.yaw) * toward(9, dt));
    p.yaw += by;
    p.turned += (by / dt - p.turned) * toward(6, dt);
    p.lean = p.bike ? within(-0.32, 0.32, -p.turned * speed * 0.045) : 0;
    p.moved = speed * dt * (cos(atan2(p.vx, p.vz) - p.yaw) < -0.3 ? -1 : 1);
    const seated = p.does === 'stay' && p.slot?.seat;
    const y = seated ? /** @type {Slot} */ (p.slot).y : near ? (w.ground(p.x, p.z) ?? p.lane.y) : p.lane.y;
    p.y += (y - p.y) * toward(9, dt);
  }

  /**
   * @param {Person} p
   * @param {number} dt
   */
  function live(p, dt) {
    const from = w.me ?? w.at;
    const near = far(p, from) < CLOSE;
    p.face = null;
    p.gazeTo = 0;
    if (p.hand === 'point' || p.hand === 'wave') p.hand = '';
    if (p.mood && now > p.mood.until) p.mood = p.mood.next ?? null;
    const seated = p.slot?.seat && p.does === 'stay';
    if (p.mood && !seated && p.does !== 'gone') MOODS[p.mood.what](p, p.mood, near);
    else DOES[p.does](p, dt, near);
    if (p.mood) {
      const to = turn(atan2(p.mood.x - p.x, p.mood.z - p.z) - p.yaw);
      p.gazeTo = abs(to) < 2.1 ? within(-1.25, 1.25, to) : 0;
    } else if (p.pose === 'talk' || seated) p.gazeTo = 0.42 * sin(now * 0.21 + p.seed) * sin(now * 0.53 + p.seed * 3);
    if (w.me && near && far(p, w.me) < HEARS) notice(p, w.me);
    if (near && !seated) for (const o of w.threats) if (far(p, o) < 18) dodge(p, o, o.r + 0.35);
    move(p, dt, near);
    p.gaze += (p.gazeTo - p.gaze) * toward(6, dt);
    p.shown = within(0, 1, p.shown + (p.does === 'gone' ? -4 : 3.5) * dt);
  }

  return {
    people,
    scenes,
    get reach() {
      return reach;
    },
    /** @param {Lane[]} next */
    setLanes(next) {
      lanes = next;
      ends.clear();
      for (const lane of lanes) {
        if (!lane.v) continue;
        const [bx, bz] = [lane.ax + lane.ux * lane.long, lane.az + lane.uz * lane.long];
        ends.add({ x: lane.ax, z: lane.az, lane, way: 1 });
        ends.add({ x: bx, z: bz, lane, way: -1 });
      }
      scanned = { x: 1e9, z: 1e9 };
    },
    /**
     * @param {Kind} kind
     * @param {Spot[]} list
     * @param {number} base
     */
    addSpots(kind, list, base) {
      for (const [k, spot] of list.entries())
        spots.add({
          id: typeof spot[3] === 'string' && kind === 'stop' ? spot[3] : `${kind} ${k} ${base}`,
          ...{ kind, spot, base },
          x: spot[0],
          z: spot[1],
        });
    },
    /**
     * @param {number} dt
     * @param {Around} around
     */
    step(dt, around) {
      w = around;
      heard = [];
      frame++;
      now += dt;
      if (!w.reach) {
        people.clear();
        scenes.clear();
        reach = 0;
        scanned = { x: 1e9, z: 1e9 };
        return;
      }
      const jumped = far(scanned, w.at) > 30;
      if (jumped || now > tended) {
        tended = now + TENDS;
        tend();
      }
      if (jumped || frame % SCAN === 0) scan();
      flock.clear();
      const from = w.me ?? w.at;
      for (const p of people.values()) if (far(p, from) < CLOSE + 8) flock.add(p);
      for (const p of people.values()) {
        live(p, dt);
        if ((p.does === 'gone' && p.shown <= 0) || (far(p, w.at) > max(reach, ASLEEP) + 4 && !p.slot)) forget(p);
        else if (!p.scene && far(p, w.at) > reach + 4) forget(p);
      }
    },
    heard: () => heard,
    /**
     * @param {{ x: number, z: number }} door
     * @param {number} many
     */
    alight(door, many) {
      for (let k = 0; k < many; k++) {
        const seed = floor(random() * 9000) + random();
        const at = { x: door.x + (random() - 0.5) * 0.9, z: door.z + (random() - 0.5) * 0.9 };
        const lane = lanes[0];
        if (!lane) return;
        wander(born(`tram ${count++}`, seed, lane, { ...at, pace: 1 + random() * 0.5, shown: -k * 1.6, bike: false }));
      }
    },
    /** @param {string} stop */
    tramAt(stop) {
      const scene = scenes.get(stop);
      if (!scene) return;
      for (const { who } of scene.slots) {
        const p = who && people.get(who);
        if (p && p.does === 'stay' && random() < 0.8) p.does = 'board';
      }
    },
    /**
     * @param {string} id
     * @param {'point' | 'shout' | 'aside'} what
     * @param {{ x: number, z: number }} at
     * @param {number} [seconds]
     */
    react(id, what, at, seconds = 2) {
      const p = people.get(id);
      if (!p || p.does === 'gone') return false;
      const d = hypot(p.x - at.x, p.z - at.z) || 1;
      const away = { vx: ((p.x - at.x) / d) * 1.8, vz: ((p.z - at.z) / d) * 1.8 };
      const mood = { what, x: at.x, z: at.z, until: now + seconds };
      const next = /** @type {Mood} */ ({ ...mood, what: 'stare' });
      p.mood = what === 'aside' ? { ...mood, ...away, until: now + min(0.5, seconds), next } : mood;
      if (what === 'shout') say(p, 'call', true);
      return true;
    },
    /** @param {{ x: number, z: number, yaw: number }} me */
    ring(me) {
      for (const p of people.values()) {
        const [dx, dz] = [p.x - me.x, p.z - me.z];
        const d = hypot(dx, dz);
        if (d > HEARS || abs(turn(atan2(dx, dz) - me.yaw)) > 0.75) continue;
        const off = dx * cos(me.yaw) - dz * sin(me.yaw);
        const way = off < 0 ? -1 : 1;
        p.glance = now + 1.2 + random();
        if (abs(off) > 1.6 || p.mood || p.slot) continue;
        const pace = 1.7;
        const go = { vx: cos(me.yaw) * way * pace, vz: -sin(me.yaw) * way * pace };
        p.mood = { what: 'aside', x: me.x, z: me.z, until: now + 0.25 + (1.6 - abs(off)) / pace, ...go };
      }
    },
    /**
     * @param {number} x
     * @param {number} z
     * @param {number} [power]
     */
    fright(x, z, power = 1) {
      for (const p of people.values()) {
        const d = hypot(p.x - x, p.z - z);
        if (d > 24 * power || p.bike || p.does === 'gone') continue;
        const stare = /** @type {Mood} */ ({ what: 'stare', x, z, until: now + 3 + random() * 4 });
        const runs = d < 6.5 * power && p.does !== 'stay';
        const flees = /** @type {Mood} */ ({ what: 'flee', x, z, until: now + 0.8 + random() * 1.1, next: stare });
        p.mood = runs ? flees : stare;
        if (d < 12 && random() < 0.3) say(p, 'fright');
      }
    },
  };
}
