/** What a game puts on the small map: lights in metres east and north, red unless they have a colour of their own, and a ring round him that shrinks from 1 to 0. */
export const lights: { now: readonly { x: number; y: number; tone?: string; name?: string; /** Which way it looks, as the player does: then a cone shows it. */ face?: number }[]; ring: number } = { now: [], ring: 0 };
