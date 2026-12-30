export interface Placed {
  level: number;
  at: readonly number[];
}
export interface Thing extends Placed {
  kind: string;
}

export const whoOf = (everybody: readonly { id: string }[], name: string): number => {
  const k = everybody.findIndex((one) => one.id === name);
  if (k < 0) console.error(`nobody called ${name}`);
  return k;
};

export const inRobe = (things: readonly Thing[], level: number, at: readonly number[]): boolean =>
  things.some(
    (t) =>
      t.level === level &&
      (t.kind === "robe" || t.kind === "robe_sash" || t.kind === "robe_red") &&
      Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < 0.35,
  );
