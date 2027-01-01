export type Frame = [at: number, script: number];
export interface Seen {
  owner: string;
  drawn: boolean;
  moved: boolean;
  changed: boolean;
}
interface Owner {
  owner: string;
  all: number;
  drawn: number;
  still: number;
}
const LATE = 0.05;
const round = (n: number): number => Math.round(n * 10) / 10;
const sorted = (list: number[]): number[] => [...list].sort((a, b) => a - b);
const median = (list: number[]): number => sorted(list)[Math.floor(list.length / 2)] ?? 0;
const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const slowest = (list: number[]): number => mean(sorted(list).slice(-Math.ceil(list.length * LATE)));
export const pace = (calls: Frame[]): Record<"frame" | "frameSlow" | "script" | "scriptSlow", number> => {
  const by = new Map<number, number>();
  for (const [at, script] of calls) by.set(at, (by.get(at) ?? 0) + script);
  const starts = sorted([...by.keys()]),
    gaps = starts.slice(1).map((at, k) => at - starts[k]),
    script = [...by.values()];
  return {
    frame: round(median(gaps)),
    frameSlow: round(slowest(gaps)),
    script: round(mean(script)),
    scriptSlow: round(slowest(script)),
  };
};
export const owners = (seen: Seen[]): Owner[] =>
  [...Map.groupBy(seen, ({ owner }) => owner)]
    .map(([owner, all]) => ({
      owner,
      all: all.length,
      drawn: all.filter((o) => o.drawn).length,
      still: all.filter((o) => !o.moved && !o.changed).length,
    }))
    .sort((a, b) => b.drawn - a.drawn);
