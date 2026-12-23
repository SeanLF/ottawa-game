import { rng } from './geom.js';

/** @typedef {import('./tramway.js').Spec} Spec */
/** @typedef {'sit' | 'hold' | 'park' | 'drive'} How */
/** @typedef {{ i: number, at: number[], how: How }} Place */
/** @typedef {Place & { seed: number }} Rider */

const SHARE = { sit: 0.42, hold: 0.2, park: 0.3, drive: 1 };

/**
 * @param {Spec} spec
 * @returns {Place[]}
 */
export function placesOf({ sections, parts }) {
  return sections.flatMap(({ part }, i) => {
    const { seats, straps, bays, driver } = parts[part];
    /** @param {How} how */
    const as = (how) => (/** @type {number[]} */ at) => ({ i, at, how });
    return [
      ...seats.map(as('sit')),
      ...straps.map(as('hold')),
      ...bays.map(as('park')),
      ...(driver ? [driver] : []).map(as('drive')),
    ];
  });
}

/**
 * @param {Place[]} places
 * @param {number} seed
 * @returns {Rider[]}
 */
export function ridersOf(places, seed) {
  const random = rng(seed);
  return places
    .map((place) => ({ ...place, seed: random() * 1000, wish: random() }))
    .filter(({ how, wish }) => wish < SHARE[how])
    .map(({ wish: _, ...rider }) => rider);
}

/**
 * @param {Place[]} places
 * @param {Rider[]} riders
 */
export function freeOf(places, riders) {
  const taken = new Set(riders.map(({ i, at }) => `${i} ${at}`));
  return places.filter(({ i, at, how }) => (how === 'sit' || how === 'hold') && !taken.has(`${i} ${at}`));
}

/** @param {Place} place */
export const eyeOf = ({ how, at }) => at[1] + (how === 'sit' ? 0.7 : 1.58);
