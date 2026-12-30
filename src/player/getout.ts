import rules from "./getout.json" with { type: "json" };

export const SLOW = rules.slow;

export type OutChoice = "steps out" | "brakes" | "jumps" | "as now";

export const chooseOut = (kind: string, speed: number, pressed: boolean, water: boolean, air: boolean): OutChoice => {
  if (air) return "as now";
  if (kind === "feet" || kind === "passenger" || kind === "seat" || kind === "swing") return "as now";
  if (!water && kind !== "wheels" && kind !== "boat") return "as now";
  if (speed <= rules.slow) return "steps out";
  return pressed ? "jumps" : "brakes";
};

export const coasts = (speed: number, row: { roll: number; drag: number }, dt: number): number => {
  const v = Math.abs(speed);
  if (v <= rules.rest) return 0;
  const slow = (row.roll + row.drag * v * v) * dt;
  return v <= slow ? 0 : Math.sign(speed) * (v - slow);
};
