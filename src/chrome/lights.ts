/** What a game puts on the small map: lights in metres east and north, and a ring round him that shrinks from 1 to 0. */
export const lights: { now: readonly { x: number; y: number }[]; ring: number } = { now: [], ring: 0 };
