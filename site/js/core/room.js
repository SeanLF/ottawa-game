/** @typedef {{ kind: number, x: number, y: number, z: number, yaw: number, v: number, lean: number }} State */
/** @typedef {{ kind: string, x: number, y: number, z: number, vx: number, vy: number, vz: number }} Shot */
/** @typedef {{ animal: number, colour: number }} Who */

const ANIMALS = [
  'Loon',
  'Beaver',
  'Moose',
  'Heron',
  'Otter',
  'Fox',
  'Lynx',
  'Marten',
  'Chickadee',
  'Porcupine',
  'Turtle',
  'Owl',
  'Muskrat',
  'Sturgeon',
  'Raven',
  'Hare',
];
const COLOURS = [
  ['Red', '#c4161c'],
  ['Blue', '#2f6fb5'],
  ['Green', '#2f8a4e'],
  ['Yellow', '#e3b021'],
  ['Purple', '#8250b0'],
  ['Orange', '#e06a1b'],
  ['Pink', '#d9578f'],
  ['Teal', '#1a8f92'],
];

/** @type {Record<string, number>} */
export const KIND = { walk: 0, bike: 1, cargo: 2, tram: 3 };
const SHOTS = ['football', 'hockey', 'snowball'];

const FAR = 24000;
const JUMP = 40;
const FADE = 0.25;
const SILENCE = 0.2;
const TICK = 0.09;

/** @type {(v: number, low: number, high: number) => number} */
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
/** @type {(a: number) => number} */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * @param {unknown} v
 * @returns {v is number}
 */
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * @param {unknown} raw
 * @param {number} from
 * @param {number} count
 * @returns {number[] | null}
 */
function numbers(raw, from, count) {
  if (!Array.isArray(raw) || raw.length < from + count) return null;
  const out = raw.slice(from, from + count);
  return out.every(isNumber) ? out : null;
}

/** @param {State} s */
export const packState = (s) => [
  s.kind,
  ...[s.x, s.y, s.z].map((v) => Math.round(v * 100)),
  Math.round(wrap(s.yaw) * 1000),
  Math.round(s.v * 100),
  Math.round(s.lean * 1000),
];

/**
 * @param {unknown} raw
 * @returns {State | null}
 */
export function readState(raw) {
  const n = numbers(raw, 0, 7);
  if (!n || !Object.values(KIND).includes(n[0])) return null;
  const [kind, x, y, z, yaw, v, lean] = n;
  return {
    kind,
    x: clamp(x / 100, -FAR, FAR),
    y: clamp(y / 100, -50, 400),
    z: clamp(z / 100, -FAR, FAR),
    yaw: clamp(yaw / 1000, -Math.PI, Math.PI),
    v: clamp(v / 100, -15, 15),
    lean: clamp(lean / 1000, -1.5, 1.5),
  };
}

/** @param {() => number} random */
export const pickWho = (random) => ({
  animal: Math.floor(random() * ANIMALS.length),
  colour: Math.floor(random() * COLOURS.length),
});

/** @param {Who} who */
export const packWho = (who) => [who.animal, who.colour];

/**
 * @param {unknown} raw
 * @returns {Who | null}
 */
export function readWho(raw) {
  const n = numbers(raw, 0, 2);
  return n && ANIMALS[n[0]] && COLOURS[n[1]] ? { animal: n[0], colour: n[1] } : null;
}

/** @param {Who} who */
export const nameOf = (who) => `${COLOURS[who.colour][0]} ${ANIMALS[who.animal]}`;
/** @param {Who} who */
export const paintOf = (who) => COLOURS[who.colour][1];

/** @param {Shot} s */
export const packShot = (s) => [s.kind, ...[s.x, s.y, s.z, s.vx, s.vy, s.vz].map((v) => Math.round(v * 100))];

/**
 * @param {unknown} raw
 * @returns {Shot | null}
 */
export function readShot(raw) {
  const n = numbers(raw, 1, 6);
  if (!n || !Array.isArray(raw) || !SHOTS.includes(raw[0])) return null;
  const [x, y, z, vx, vy, vz] = n.map((v) => v / 100);
  return {
    kind: raw[0],
    x: clamp(x, -FAR, FAR),
    y: clamp(y, -50, 400),
    z: clamp(z, -FAR, FAR),
    vx: clamp(vx, -30, 30),
    vy: clamp(vy, -30, 30),
    vz: clamp(vz, -30, 30),
  };
}

/**
 * @param {State} a
 * @param {State} b
 * @param {number} t
 * @returns {State}
 */
function between(a, b, t) {
  /** @type {(p: number, q: number) => number} */
  const mix = (p, q) => p * (1 - t) + q * t;
  return {
    kind: t < 1 ? a.kind : b.kind,
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    z: mix(a.z, b.z),
    yaw: wrap(a.yaw + wrap(b.yaw - a.yaw) * t),
    v: mix(a.v, b.v),
    lean: mix(a.lean, b.lean),
  };
}

export function makeTrack() {
  /** @type {{ at: number, state: State, jump: boolean }[]} */
  let seen = [];

  return {
    /**
     * @param {State} state
     * @param {number} at
     */
    push(state, at) {
      const last = seen.at(-1);
      const jump = !last || Math.hypot(state.x - last.state.x, state.z - last.state.z) > JUMP;
      if (last && !jump && at - last.at > SILENCE) seen.push({ at: at - TICK, state: last.state, jump: false });
      seen.push({ at: last ? Math.max(at, last.at) : at, state, jump });
      seen = seen.slice(-40);
    },
    /** @param {number} at */
    at(at) {
      const next = seen.findIndex((s) => s.at > at);
      const i = next < 0 ? seen.length - 1 : next - 1;
      if (i < 0) return { state: seen[0].state, shown: 0 };
      let j = i;
      while (j > 0 && !seen[j].jump) j--;
      const since = seen[j].jump ? at - seen[j].at : Number.POSITIVE_INFINITY;
      if (since < FADE && j > 0) return { state: seen[j - 1].state, shown: 1 - since / FADE };
      const a = seen[i];
      const b = seen[i + 1];
      const state = b && !b.jump && b.at > a.at ? between(a.state, b.state, (at - a.at) / (b.at - a.at)) : a.state;
      return { state, shown: clamp((since - (j > 0 ? FADE : 0)) / FADE, 0, 1) };
    },
  };
}

/**
 * @param {number} perSecond
 * @param {number} burst
 */
export function makeBucket(perSecond, burst) {
  let left = burst;
  let last = 0;
  /** @param {number} now */
  return (now) => {
    left = Math.min(burst, left + Math.max(0, now - last) * perSecond);
    last = now;
    if (left < 1) return false;
    left--;
    return true;
  };
}
