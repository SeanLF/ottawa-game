import rules from "./trams.json" with { type: "json" };

export type Drive = (typeof rules)["electric" | "horse"]["drive"];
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
export const bends = (angle: number, over: number): number =>
  Math.sqrt((rules.lean * over) / Math.max(1e-3, Math.abs(angle)));
