/** @typedef {import('./lots.js').Lots} Lots */
/** @typedef {import('./facade.js').Fabric} Fabric */
/** @typedef {import('./facade.js').Layout} Layout */
/** @typedef {'board' | 'letters' | 'gilt' | 'neon' | 'banner'} SignKind */
/** @typedef {'serif' | 'slab' | 'script' | 'sans' | 'hand' | 'poster'} Lettering */
/**
 * @typedef {object} Trade
 * @property {string} id
 * @property {string} use
 * @property {number} per
 * @property {string} en
 * @property {string} fr
 * @property {[string, string]} call
 * @property {string[]} owners
 * @property {SignKind[]} signs
 * @property {Lettering[]} letters
 * @property {string} goods
 * @property {boolean} awake
 * @property {[string, string][]} jokes
 */
/** @typedef {[name: string, x: number, z: number]} Place */
/** @typedef {{ trade: number, name: string, line: string, french: boolean }} Business */

export {};
