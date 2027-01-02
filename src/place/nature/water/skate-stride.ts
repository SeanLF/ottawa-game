import rules from "./boaters.json" with { type: "json" };

export type Act = [first: number, count: number, fps: number, phase: number];
type Acts = Partial<Record<string, number[]>>;
export const strideOf = (acts: Acts, pace: number, calm: boolean, phase: number): Act => {
  const skate = (calm ? acts["skate-calm"] : undefined) ?? acts.skate,
    [first, count, fps, speed] = skate ?? acts.walk ?? [0, 1, 1, 1];
  return [first, count, skate ? fps * (0.5 + (0.5 * pace) / speed) : fps * (0.42 + pace * 0.05), phase * count];
};
export const aside = (along: number, over: number): number => {
  const { room, ahead } = rules.skaters,
    near = Math.max(0, 1 - Math.abs(along) / ahead);
  return Math.abs(over) >= room ? 0 : (over < 0 ? -1 : 1) * (room - Math.abs(over)) * Math.min(1, near * 2);
};
export const swayAt = ([, count, fps, phase]: Act, now: number): { right: number; turn: number } => {
  const { rightmost } = rules.skaters,
    at = ((((now * fps + phase) / count) % 1) - rightmost) * Math.PI * 2;
  return { right: Math.cos(at), turn: Math.sin(at) };
};
