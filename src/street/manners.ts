import raw from "./manners.json" with { type: "json" };

/** What a driver does that the law does not like. Most do nothing of the kind. */
export type Fault = "speeds" | "rolls" | "dreams" | "dawdles";
export const manners = raw;
/** Always the same for the same driver, from his own number. */
export const fault = (own: number): Fault | null => {
  let luck = (own * 0.2360679775) % 1;
  for (const [name, share] of Object.entries(raw.shares) as [Fault, number][]) {
    if (luck < share) return name;
    luck -= share;
  }
  return null;
};
/** How many times the allowed speed he drives where the street is straight. */
export const hurry = (own: number): number => {
  const does = fault(own),
    luck = (own * 0.5545497331) % 1,
    { from, to } = does === "speeds" ? raw.speeds : does === "dawdles" ? raw.dawdles : raw.others;
  return from + (to - from) * luck;
};
/** Seconds for which a light that has just turned red is still green to him. */
export const late = (own: number): number => (fault(own) === "rolls" ? raw.late : 0);
interface Leg {
  key: number;
}
/** Where the one ahead goes from the street he is on, for a patrol car that follows: null when it has lost him. */
export const follows = <L extends Leg>(mine: number, legs: readonly L[], leads: (key: number) => boolean): L | null => {
  const at = legs.findIndex((l) => l.key === mine),
    next = legs[at + 1];
  return next && leads(next.key) ? next : null;
};
/** Did he drive over a red light: he comes into the junction, faster than somebody who has stopped first. `was`: the lights he was already at. */
export const crossed = (
  now: readonly number[],
  was: readonly number[],
  speed: number,
  red: (light: number) => boolean,
): number | null => (speed < raw.camera.least ? null : (now.find((k) => !was.includes(k) && red(k)) ?? null));
/** Too fast to be let off. */
export const speeding = (speed: number, limit: number): boolean => speed > limit * raw.radar.times + raw.radar.more;
