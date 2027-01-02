import table from "../../../base/core/moods.json" with { type: "json" };

export const moodOf = (name: keyof typeof table) => table[name];

export const seesDanger = (
  here: { x: number; y: number },
  threats: readonly { x: number; y: number }[],
  notice: number,
  sees: (p: { x: number; y: number }) => boolean,
): boolean => threats.some((p) => Math.hypot(p.x - here.x, p.y - here.y) < notice && sees(p));
