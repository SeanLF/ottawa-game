import { newState, reduce } from './rules.js';

/** @typedef {import('./rules.js').Book} Book */
/** @typedef {import('./rules.js').State} State */
/** @typedef {import('./rules.js').GameEvent} GameEvent */
/** @typedef {import('./rules.js').Effect} Effect */

const LONGEST = 6000;

/**
 * @param {Book} book
 * @param {State} from
 * @param {GameEvent[]} events
 */
export const replay = (book, from, events) => events.reduce((state, event) => reduce(book, state, event).state, from);

/**
 * @param {Book} book
 * @param {State} [from]
 */
export function makeGame(book, from = newState(book)) {
  let start = from;
  let state = from;
  /** @type {GameEvent[]} */
  let events = [];
  return {
    get state() {
      return state;
    },
    get log() {
      return { from: start, events };
    },
    /**
     * @param {GameEvent} event
     * @returns {Effect[]}
     */
    send(event) {
      const next = reduce(book, state, event);
      state = next.state;
      events.push(event);
      if (events.length >= LONGEST) {
        start = state;
        events = [];
      }
      return next.effects;
    },
    restart() {
      start = state = newState(book);
      events = [];
    },
  };
}

/**
 * @param {unknown} a
 * @param {unknown} b
 */
const alike = (a, b) => Array.isArray(a) === Array.isArray(b) && typeof a === typeof b && a !== null;

/**
 * @param {Book} book
 * @param {string | null} text
 * @returns {State | null}
 */
export function readSave(book, text) {
  const fresh = newState(book);
  try {
    const saved = JSON.parse(text ?? 'null');
    if (saved?.v !== fresh.v) return null;
    /** @type {Record<string, unknown>} */
    const state = { ...fresh };
    for (const [key, value] of Object.entries(fresh)) {
      if (value === null || !(key in saved)) continue;
      if (!alike(saved[key], value)) return null;
      if (typeof value === 'number' && !Number.isFinite(saved[key])) return null;
      state[key] = saved[key];
    }
    const next = /** @type {State} */ (state);
    next.heat = 0;
    next.marks = [];
    next.money = Math.max(0, Math.round(next.money));
    next.leads = next.leads.filter((id) => id in book.jobs);
    next.things = next.things.filter((id) => id in book.things);
    return next.leads.length ? next : { ...next, leads: [...book.start.leads] };
  } catch {
    return null;
  }
}

/** @param {State} state */
export const writeSave = (state) => JSON.stringify({ ...state, job: null, after: null, tab: null, stop: null });
