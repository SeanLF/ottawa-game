import rules from "./wave.json" with { type: "json" };

export const { end } = rules;
export const front = (seconds: number, lift: number): number => {
  const reach = Math.min(rules.far, Math.max(rules.near, rules.near + rules.high * lift)), t = Math.max(0, seconds) / rules.seconds;
  return Math.min(end, reach * (t < 1 ? t * t : 2 * t - 1));
};
