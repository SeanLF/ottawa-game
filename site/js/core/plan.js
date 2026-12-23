import { gunzip } from './bytes.js';
import { inRing, toRing } from './geom.js';
import { decodeLots } from './lots.js';

/** @typedef {[name: string, kind: number, x: number, z: number, radius: number, station: string]} Venue */
/**
 * @typedef {object} City
 * @property {[number, number]} o
 * @property {[number, number, number]} n
 * @property {number[][]} bc
 * @property {string} bld
 * @property {string} tree
 * @property {string} blk
 * @property {string} bo
 * @property {string} bp
 * @property {string} bi
 * @property {string} cx
 * @property {string} gt
 * @property {string} bd
 * @property {string} [tr]
 */
/**
 * @typedef {object} Blocks
 * @property {number} n
 * @property {Uint8Array} dist
 * @property {Uint8Array} park
 * @property {(number[] | undefined)[]} paths
 * @property {Map<number, Venue>} venue
 * @property {(i: number) => number[]} ring
 * @property {(i: number) => [number, number]} at
 * @property {(i: number) => [number, number, number, number] | null} gate
 * @property {(i: number, x: number, z: number, margin: number) => boolean} inside
 * @property {(i: number) => Uint16Array} facts
 */

const PUBLIC_PLACE = 3;

/**
 * @param {Blocks} blocks
 * @param {Venue[]} venues
 */
function placeVenues(blocks, venues) {
  const free = [];
  for (let i = 0; i < blocks.n; i++) if (blocks.park[i] === PUBLIC_PLACE) free.push(i);
  for (const v of venues) {
    let best = -1;
    let near = 60;
    for (const i of free) {
      const [x, z] = blocks.at(i);
      const d = Math.hypot(x - v[2], z - v[3]);
      if (d >= near) continue;
      near = d;
      best = i;
    }
    if (best >= 0) blocks.venue.set(best, v);
  }
}

/**
 * @param {[number, number, number, number]} gate
 * @param {[number, number]} middle
 */
function walkThrough([x0, z0, x1, z1], [mx, mz]) {
  const path = [];
  for (let t = 0; t <= 1.001; t += 0.125) {
    const u = 1 - t;
    const k = 2 * u * t * 1.4;
    path.push(x0 * u + x1 * t + (mx - (x0 + x1) / 2) * k, z0 * u + z1 * t + (mz - (z0 + z1) / 2) * k);
  }
  return path;
}

/**
 * @param {City} city
 * @param {Venue[]} venues
 */
export async function decodePlan(city, venues) {
  const [lots, tree, corners, starts, park, facts, centres, gates, dist] = await Promise.all(
    [city.bld, city.tree, city.blk, city.bo, city.bp, city.bi, city.cx, city.gt, city.bd].map(gunzip),
  );
  const [ox, oz] = city.o;
  const corner = new Uint16Array(corners);
  const start = new Uint32Array(starts);
  const fact = new Uint16Array(facts);
  const centre = new Uint16Array(centres);
  const gate = new Uint16Array(gates);
  /** @type {number[][]} */
  const rings = [];

  /** @type {Blocks} */
  const blocks = {
    n: city.n[2],
    dist: new Uint8Array(dist),
    park: new Uint8Array(park),
    paths: [],
    venue: new Map(),
    ring(i) {
      if (rings[i]) return rings[i];
      const ring = [];
      for (let k = start[i]; k < start[i + 1]; k++) ring.push(corner[k * 2] / 2 + ox, corner[k * 2 + 1] / 2 + oz);
      rings[i] = ring;
      return ring;
    },
    at: (i) => [centre[i * 2] / 2 + ox, centre[i * 2 + 1] / 2 + oz],
    gate(i) {
      const [x0, z0, x1, z1] = gate.subarray(i * 4, i * 4 + 4);
      return x0 || z0 || x1 ? [x0 / 2 + ox, z0 / 2 + oz, x1 / 2 + ox, z1 / 2 + oz] : null;
    },
    inside: (i, x, z, margin) => inRing(blocks.ring(i), x, z) && toRing(blocks.ring(i), x, z) > margin,
    facts: (i) => fact.subarray(i * 5, i * 5 + 5),
  };
  placeVenues(blocks, venues);
  for (let i = 0; i < blocks.n; i++) {
    const g = blocks.gate(i);
    if (g) blocks.paths[i] = walkThrough(g, blocks.at(i));
  }
  const trade = city.tr ? { trade: new Uint8Array(await gunzip(city.tr)) } : {};
  return { blocks, lots: { ...decodeLots(lots, city.o, city.bc), ...trade }, tree };
}
