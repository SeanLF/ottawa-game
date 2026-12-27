import rules from "./stare.json" with { type: "json" };

/** What a walker does who sees a gun in his hand: `starts` is the first fright, `back` steps away with the hands up, `hurries` turns and walks off fast. */
export type Look = "calm" | "starts" | "stares" | "hands" | "back" | "hurries" | "films" | "runs";
export interface Stare {
  does: Look;
  since: number;
  saw: number;
  near: boolean;
}
/** `held` says that he holds it up now, `front` is 1 straight ahead of the walker and -1 behind him, `open` that no wall is between them, `aimed` that it points at this one. `guards` is a child, or somebody with a child or a pram. */
export interface Sight {
  t: number;
  own: number;
  held: boolean;
  far: number;
  front: number;
  open: () => boolean;
  aimed: boolean;
  guards: boolean /** It is a bat or a sword: that frightens only from close by. */;
  blade?: boolean;
}
type Weights = Partial<Record<Exclude<Look, "calm" | "starts">, number>>;

const EDGE = 0.1,
  BESIDE = 2.5,
  SOON = 0.15,
  luck = (own: number, salt: number): number => (own * salt) % 1;
export const unaware = (): Stare => ({ does: "calm", since: -99, saw: -99, near: false });
/** From how far off he notices it: some only when they almost run into it. */
export const reachOf = (own: number): number =>
  luck(own, 0.7071) < rules.misses ? rules.late : rules.sees * (0.7 + 0.3 * luck(own, 0.4142));
const seen = ({ own, held, far, front, open, aimed, blade }: Sight): boolean =>
  held &&
  (blade ? far < rules.blade : aimed ? far < rules.aims : far < reachOf(own)) &&
  (front > EDGE || far < BESIDE || aimed) &&
  open();
/** Whether the gun points at somebody at this place. `way` is where it points, as a flat direction of length 1. */
export const points = (
  from: { x: number; y: number },
  way: readonly [number, number],
  { x, y }: { x: number; y: number },
): boolean => {
  const dx = x - from.x,
    dy = y - from.y,
    along = dx * way[0] + dy * way[1];
  return along > 0 && along < rules.aims && Math.abs(dx * way[1] - dy * way[0]) < rules.wide;
};
const pick = (weights: Weights, toss: number, without: readonly string[]): Look => {
  const all = (Object.entries(weights) as [Look, number][]).filter(([w]) => !without.includes(w));
  let left = toss * all.reduce((a, [, n]) => a + n, 0);
  for (const [w, n] of all) {
    left -= n;
    if (left <= 0) return w;
  }
  return "hurries";
};
export const next = (was: Stare, now: Sight): Stare => {
  const { t, own, far, aimed, guards } = now,
    sees = seen(now),
    n = sees ? { ...was, saw: t } : was,
    to = (does: Look, near = n.near): Stare => ({ does, since: t, saw: n.saw, near });
  if (n.does === "calm") return sees ? to("starts", false) : n;
  if (t - n.saw > rules.calms) return unaware();
  if (sees && aimed && n.does !== "runs" && n.does !== "hands")
    return n.does === "starts" && t - n.since < SOON
      ? n
      : to(guards ? "runs" : pick(rules.aimed, luck(own, 0.6180339887), []), true);
  if (n.does === "starts") {
    if (t - n.since < rules.starts[0] + (rules.starts[1] - rules.starts[0]) * luck(own, 0.7548)) return n;
    if (guards) return to("hurries", true);
    return to(
      far < rules.near
        ? pick(rules.close, luck(own, 0.5698), [])
        : pick(rules.far, luck(own, 0.5698), far < rules.films ? ["films"] : []),
      far < rules.near,
    );
  }
  if ((n.does === "back" && t - n.since > rules.backs) || (n.does === "hands" && !aimed && t - n.since > rules.holds))
    return to("hurries", true);
  if (sees && !n.near && far < rules.near && n.does !== "hurries" && n.does !== "runs")
    return to(pick(rules.close, luck(own, 0.8191), []), true);
  return n;
};
export const paces = { walk: rules.walk, run: rules.run, step: rules.step };
