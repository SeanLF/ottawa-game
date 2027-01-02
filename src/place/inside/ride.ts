export interface Ride {
  act: "waits" | "shuts" | "goes";
  stop: 0 | 1;
  from: 0 | 1;
  open: number;
  t: number;
}
export const TIMES = { door: 0.9, goes: 4.4 };
const PASSES = 0.75;
export const rests = (stop: 0 | 1): Ride => ({ act: "waits", stop, from: stop, open: 0, t: 0 });
export const barred = ({ act, open }: Ride): boolean => act !== "waits" || open < PASSES;
const gone = ({ act, t }: Ride): number => {
  if (act !== "goes") return 1;
  const u = Math.min(1, t / TIMES.goes);
  return u * u * (3 - 2 * u);
};
export const height = (r: Ride, stops: readonly [number, number]): number =>
  stops[r.from] + (stops[r.stop] - stops[r.from]) * gone(r);
export const step = (
  r: Ride,
  dt: number,
  { near, within, asked }: { near: boolean; within: boolean; asked: boolean },
): { ride: Ride; moves: boolean } => {
  const by = dt / TIMES.door;
  if (r.act === "goes")
    return {
      ride: r.t + dt < TIMES.goes ? { ...r, t: r.t + dt } : { ...r, act: "waits", from: r.stop, t: 0 },
      moves: false,
    };
  if (r.act === "shuts") {
    if (!within) return { ride: { ...r, act: "waits" }, moves: false };
    if (r.open > by) return { ride: { ...r, open: r.open - by }, moves: false };
    return { ride: { act: "goes", stop: r.stop ? 0 : 1, from: r.stop, open: 0, t: 0 }, moves: true };
  }
  if (asked && within) return { ride: { ...r, act: "shuts" }, moves: false };
  return { ride: { ...r, open: Math.max(0, Math.min(1, r.open + (near ? by : -by))) }, moves: false };
};
