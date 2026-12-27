export interface Car {
  model: string;
  paint: string;
}
/** What the valet does with his car. `since`: when he began, in seconds. */
export type Valet =
  { does: "waits" } | { does: "keeps"; car: Car } | { does: "takes" | "brings"; car: Car; since: number };
export interface Before {
  t: number /** The car that he sits in and has stopped before the door. */;
  stops: Car | null /** The car that he sits in, wherever that is. */;
  drives: Car | null /** He stands beside the valet. */;
  beside: boolean /** He can see the place where the car goes from or comes to. */;
  sees: boolean;
}
export const IDLE: Valet = { does: "waits" };
/** Seconds until the car goes or comes: sooner when nobody sees it, or it would vanish before his eyes. */
const SEEN = 7,
  UNSEEN = 1.5;
const same = (a: Car, b: Car | null): boolean =>
  b !== null && a.model === b.model && a.paint.toLowerCase() === b.paint.toLowerCase();
/** What the valet can do for him now. */
export const offerOf = (v: Valet, b: Before): string | null =>
  v.does === "waits" && b.stops
    ? "Give the valet your car"
    : v.does === "keeps" && b.beside
      ? "Ask for your car"
      : null;
export const asked = (v: Valet, b: Before): Valet =>
  offerOf(v, b) === null
    ? v
    : v.does === "keeps"
      ? { does: "brings", car: v.car, since: b.t }
      : b.stops
        ? { does: "takes", car: b.stops, since: b.t }
        : v;
/** One moment later: what he does then, and where the car has to go. Whoever sits in his car again has it back. */
export const onward = (v: Valet, b: Before): { now: Valet; puts: "lot" | "back" | null } => {
  if (v.does === "waits" || (v.does === "keeps" && !same(v.car, b.drives))) return { now: v, puts: null };
  if (v.does === "keeps" || (same(v.car, b.drives) && b.t - v.since > UNSEEN)) return { now: IDLE, puts: null };
  if (b.t - v.since < (b.sees ? SEEN : UNSEEN)) return { now: v, puts: null };
  return v.does === "takes" ? { now: { does: "keeps", car: v.car }, puts: "lot" } : { now: IDLE, puts: "back" };
};
