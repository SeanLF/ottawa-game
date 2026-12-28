import type { Kind } from "./item-kind.ts";

export const kindTop = ({ looks, size }: Pick<Kind, "looks" | "size">, top: (name: string) => number): number => {
  let high = -Infinity;
  for (const { parts } of looks) {
    for (const [name, , , up = 0] of parts) high = Math.max(high, up + top(name));
  }
  return high * (size?.[1] ?? 1);
};

export const missingSolid = ({ low, solid }: Pick<Kind, "low" | "solid">, top: number, limit: number): boolean =>
  !low && solid.length === 0 && top > limit;
