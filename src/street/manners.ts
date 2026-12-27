import raw from "./manners.json" with { type: "json" };

export type Fault = "speeds" | "rolls" | "dreams" | "dawdles";
export const manners = raw;
export const fault = (own: number): Fault | null => {
  let luck = (own * 0.2360679775) % 1;
  for (const [name, share] of Object.entries(raw.shares) as [Fault, number][]) {
    if (luck < share) return name;
    luck -= share;
  }
  return null;
};
export const hurry = (own: number): number => {
  const does = fault(own),
    luck = (own * 0.5545497331) % 1,
    { from, to } = does === "speeds" ? raw.speeds : does === "dawdles" ? raw.dawdles : raw.others;
  return from + (to - from) * luck;
};
export const late = (own: number): number => (fault(own) === "rolls" ? raw.late : 0);
interface Leg {
  key: number;
}
export const follows = <L extends Leg>(mine: number, legs: readonly L[], leads: (key: number) => boolean): L | null => {
  const at = legs.findIndex((l) => l.key === mine),
    next = legs[at + 1];
  return next && leads(next.key) ? next : null;
};
export const crossed = (
  now: readonly number[],
  was: readonly number[],
  speed: number,
  red: (light: number) => boolean,
): number | null => (speed < raw.camera.least ? null : (now.find((k) => !was.includes(k) && red(k)) ?? null));
export const speeding = (speed: number, limit: number): boolean => speed > limit * raw.radar.times + raw.radar.more;
