import type { Piste } from "./lines.ts";

/** A skier on a trail: metres from its first point, and whether the way goes with its points or against them. */
export interface Run {
  trail: number;
  s: number;
  forth: boolean;
}
type Net = readonly Pick<Piste, "at">[];
const JOINS = 5,
  lengths = new WeakMap<Net[number], number[]>();
const farOf = (p: Net[number]): number[] => {
  const known =
    lengths.get(p) ??
    p.at.reduce<number[]>((all, [x, y], k) => {
      all.push(k ? all[k - 1] + Math.hypot(x - p.at[k - 1][0], y - p.at[k - 1][1]) : 0);
      return all;
    }, []);
  lengths.set(p, known);
  return known;
};
export const longOf = (p: Net[number]): number => farOf(p)[p.at.length - 1];
export const placeOn = (net: Net, { trail, s, forth }: Run, aside = 0): { x: number; y: number; face: number } => {
  const { at } = net[trail],
    far = farOf(net[trail]),
    end = far.findIndex((f, k) => k > 0 && f >= s),
    k = end < 0 ? at.length - 1 : end,
    [ax, ay] = at[k - 1],
    [bx, by] = at[k],
    long = far[k] - far[k - 1] || 1,
    t = (s - far[k - 1]) / long,
    dx = (bx - ax) / long,
    dy = (by - ay) / long,
    way = forth ? 1 : -1;
  return {
    x: ax + (bx - ax) * t + dy * aside,
    y: ay + (by - ay) * t - dx * aside,
    face: Math.atan2(dy * way, dx * way),
  };
};
/** Goes on by some metres. Where a trail ends another one that begins there is taken, `pick` from 0 to 1 says which; where none does, the skier turns round. */
export const onward = (net: Net, run: Run, by: number, pick: number): Run => {
  const s = run.s + (run.forth ? by : -by),
    long = longOf(net[run.trail]);
  if (s >= 0 && s <= long) return { ...run, s };
  const own = net[run.trail].at,
    [x, y] = run.forth ? own[own.length - 1] : own[0],
    over = run.forth ? s - long : -s,
    close = ([a, b]: readonly [number, number]) => Math.hypot(a - x, b - y) < JOINS;
  const next = net.flatMap(({ at }, trail): Run[] =>
    trail === run.trail
      ? []
      : [
          ...(close(at[0]) ? [{ trail, s: over, forth: true }] : []),
          ...(close(at[at.length - 1]) ? [{ trail, s: longOf(net[trail]) - over, forth: false }] : []),
        ],
  );
  return next.length
    ? next[Math.min(next.length - 1, Math.floor(pick * next.length))]
    : { ...run, forth: !run.forth, s: run.forth ? long - over : over };
};

const HOURS = [8.5, 20.5];
/** People roll on dry paths by day from May to October. */
export const rolls = ({
  month,
  hour,
  snow,
  rain,
}: {
  month: number;
  hour: number;
  snow: number;
  rain: number;
}): boolean => month >= 5 && month <= 10 && hour >= HOURS[0] && hour <= HOURS[1] && snow === 0 && rain < 0.1;
