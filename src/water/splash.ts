import raw from "./marks.json" with { type: "json" };

/** Something went into the water there: map metres, the height of the water, how fast it came down in metres a second and how large it is in metres. */
export interface Splash {
  x: number;
  y: number;
  z: number;
  speed: number;
  size: number;
}
/** A ring on the water: when it begins, how long it is seen and how wide it is at first. */
export interface Ring {
  x: number;
  y: number;
  z: number;
  from: number;
  lasts: number;
  size: number;
  strong: number;
}
const { rings, spray, wakes } = raw;
/** The rings that run out of a splash: a small thing makes short faint ones, a car large ones. What slips in slowly makes none. */
export const ringsOf = ({ x, y, z, speed, size }: Splash, now: number): Ring[] => {
  const much = speed * size;
  if (much < rings.least) return [];
  const [least, most] = rings.lasts,
    strong = Math.min(1, 0.35 + much / 12),
    lasts = least + (most - least) * Math.min(1, much / 14);
  return Array.from({ length: rings.many }, (_, k) => ({
    x,
    y,
    z,
    from: now + k * rings.apart,
    lasts,
    size: size * 0.5,
    strong: strong * 0.75 ** k,
  }));
};
/** How wide a ring is at an instant, and how much of it is still seen. Null before and after. */
export const ringAt = ({ from, lasts, size, strong }: Ring, now: number): { wide: number; seen: number } | null => {
  const age = (now - from) / lasts;
  return age < 0 || age >= 1 ? null : { wide: size + rings.spreads * (now - from), seen: strong * (1 - age) ** 1.5 };
};
/** How fast water flies up from a splash. */
export const riseOf = ({ speed, size }: Splash): number =>
  Math.min(spray.most, speed * spray.rises * Math.min(1.4, 0.5 + size * 0.5));
/** How long and how wide the wake of a boat is: null when it hardly moves. */
export const wakeOf = (pace: number, long: number): { long: number; wide: number } | null => {
  const all = long * wakes.lengths + pace * wakes.seconds;
  return pace < wakes.least ? null : { long: all, wide: all * wakes.opens * 2 };
};
