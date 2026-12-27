import rules from "./wave.json" with { type: "json" };

export const { blend, end } = rules;
export const front = (seconds: number, lift: number): number => {
  const reach = Math.min(rules.far, Math.max(rules.near, rules.near + rules.high * lift)), t = Math.max(0, seconds) / rules.seconds;
  return Math.min(end, reach * (t < 1 ? t * t : 2 * t - 1));
};

export const beforeFront = (edge: { x: number; y: number; z: number; w: number }, x?: number, y?: number): boolean =>
  edge.w !== 0 && (x === undefined || y === undefined || Math.hypot(x - edge.x, y - edge.y) > edge.z);

export const warmLimit = rules.warm;
export const warmed = (compile: Promise<unknown>, limit: Promise<unknown>) => Promise.race([
  compile.then(() => "ready" as const, () => "failed" as const),
  limit.then(() => "deadline" as const),
]);
