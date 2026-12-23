const GOODS = [
  'Warm bread',
  'A birthday cake',
  'Library books',
  'Fresh tulips',
  'A repaired violin',
  'Soup for a neighbour',
  'Skates, just sharpened',
  'A box of tomatoes',
];

const LOADS = [
  'Six crates of apples',
  'A sofa',
  'Firewood for the rink hut',
  'A canoe rack',
  'Chairs for a wedding',
  'Compost for the allotments',
];

const PACE = 4.6;
const CARGO_PACE = 3.6;
const GRACE = 22;

/**
 * @param {number} done
 * @returns {[number, number]}
 */
const jobRange = (done) => [260 + done * 40, 620 + done * 60];

/**
 * @param {number} metres
 * @param {boolean} cargo
 */
const jobTime = (metres, cargo) => metres / (cargo ? CARGO_PACE : PACE) + GRACE;

/** @typedef {{ x: number, z: number }} Place */
/** @typedef {Place & { what: string, to: string, left: number, worth: number, cargo: boolean }} Job */
/**
 * @typedef {{ type: 'started' } & Place
 *   | { type: 'took', cargo: boolean } & Place
 *   | { type: 'waited', seconds: number }
 *   | { type: 'arrived' } & Place} PlayEvent
 */

/**
 * @param {{
 *   random: () => number, doors: number, door: (i: number) => number[],
 *   blocked: (x: number, z: number) => boolean, placeName: (x: number, z: number) => string,
 * }} city
 */
export function makeDeliveries({ random, doors, door, blocked, placeName }) {
  /** @type {{ job: Job | null, done: number }} */
  const book = { job: null, done: 0 };
  let cargo = false;

  /**
   * @param {Place} from
   * @returns {Job | null}
   */
  function pick(from) {
    const [near, far] = jobRange(book.done);
    const goods = cargo ? LOADS : GOODS;
    for (let i = 0; i < 400; i++) {
      const [x, z] = door(Math.floor(random() * doors));
      const metres = Math.hypot(x - from.x, z - from.z);
      if (metres < near || metres > far || blocked((x + from.x) / 2, (z + from.z) / 2)) continue;
      const what = goods[Math.floor(random() * goods.length)];
      return { x, z, cargo, worth: cargo ? 3 : 1, left: jobTime(metres, cargo), what, to: placeName(x, z) };
    }
    return null;
  }
  /** @param {Place} from */
  function offer(from) {
    book.job = pick(from);
    return book.job && `${book.job.what}, to ${book.job.to}. Follow the light.`;
  }

  return {
    book,
    /**
     * @param {PlayEvent} event
     * @returns {string | null}
     */
    on(event) {
      const { job } = book;
      switch (event.type) {
        case 'started':
          return offer(event);
        case 'took':
          cargo = event.cargo;
          return cargo && !job?.cargo ? offer(event) : null;
        case 'waited':
          if (job) job.left -= event.seconds;
          return null;
        case 'arrived':
          if (!job) return null;
          book.done += job.worth;
          book.job = null;
          return job.left > 0 ? 'Delivered on time.' : 'Delivered, a little late.';
      }
    },
  };
}
