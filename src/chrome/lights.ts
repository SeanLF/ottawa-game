/** What a game puts on the small map: lights in metres east and north, red unless they have a colour of their own, and the circle in which they look for him, in metres, which fades while he is forgotten: `much` goes from 1 to 0. */
export const lights: {
  now: readonly {
    x: number;
    y: number;
    tone?: string;
    name?: string /** Which way it looks, as the player does: then a cone shows it. */;
    face?: number;
  }[];
  ring: {
    x: number;
    y: number;
    wide: number;
    much: number;
  } | null /** They all come close to him, so the small map looks closer. */;
  close: boolean;
} = { now: [], ring: null, close: false };
