import rules from "./trams.json" with { type: "json" };

export type Drive = (typeof rules)["electric" | "horse"]["drive"];
/** How fast a tram goes after `dt` that he drives: `wish` from 1, faster, to -1, the brake. It rolls on by itself, never faster than its `top`, and stops by itself before what stands `free` metres ahead. */
export const driven = (
  v: number,
  wish: number,
  { top, push, brake, drag }: Pick<Drive, "top" | "push" | "brake" | "drag">,
  free: number,
  dt: number,
): number => {
  const next = v + (wish > 0 ? push * wish * (1 - v / top) : brake * wish - drag) * dt;
  return Math.max(0, Math.min(next, Math.sqrt(2 * brake * Math.max(0, free))));
};
/** How fast it may take the bend that turns it by `angle` over so many metres, for people who stand in it. */
export const bends = (angle: number, over: number): number =>
  Math.sqrt((rules.lean * over) / Math.max(1e-3, Math.abs(angle)));
