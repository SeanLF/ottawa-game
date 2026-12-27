/** An elevator between two stops. Its two cars are alike and look the same way, so he changes floors while its doors are shut: `from` and `to` are the stops, `open` how far the doors are open. */
export interface Ride {
  act: "waits" | "shuts" | "goes";
  stop: 0 | 1;
  from: 0 | 1;
  open: number;
  t: number;
}
/** Seconds that the doors take, and that it is on its way with its doors shut. */
export const TIMES = { door: 0.9, goes: 4.4 };
/** From how far open on one can walk through its doors. */
const PASSES = 0.75;
export const rests = (stop: 0 | 1): Ride => ({ act: "waits", stop, from: stop, open: 0, t: 0 });
export const barred = ({ act, open }: Ride): boolean => act !== "waits" || open < PASSES;
/** How far it has come, from 0 to 1: it starts and stops softly. */
const gone = ({ act, t }: Ride): number => {
  if (act !== "goes") return 1;
  const u = Math.min(1, t / TIMES.goes);
  return u * u * (3 - 2 * u);
};
/** The height that its display shows. */
export const height = (r: Ride, stops: readonly [number, number]): number =>
  stops[r.from] + (stops[r.stop] - stops[r.from]) * gone(r);
/** One step of it. `near`: somebody stands before its doors or in it. `within`: he is in it, clear of the doors. `asked`: he wants to ride. */
export const step = (
  r: Ride,
  dt: number,
  { near, within, asked }: { near: boolean; within: boolean; asked: boolean },
): { ride: Ride /** He has to be put on the other floor now. */; moves: boolean } => {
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
