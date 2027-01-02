import type { Exhibit } from "./items-layout.ts";
import sizes from "./items-sizes.json" with { type: "json" };
import data from "./items.json" with { type: "json" };

type Size = [wide: number, tall: number, deep: number];
export const sized = (item: Omit<Exhibit, "radius" | "height">): Exhibit => {
  const [wide, height, deep] = (sizes as unknown as Record<string, Size>)[item.id] ?? [0, 1, 0],
    across = Math.max(data.label.width, wide),
    along = Math.max(data.label.width, deep);
  return { ...item, height, wide: across, deep: along, radius: Math.max(across, along) / 2 };
};
