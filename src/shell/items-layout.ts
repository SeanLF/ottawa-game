import type { Light } from "../design/item-kind.ts";
import data from "./items.json" with { type: "json" };

const { groups, spacing } = data as unknown as {
  groups: { name: string; kinds: string[]; shrubs?: boolean }[];
  spacing: typeof data.spacing;
};

export interface Exhibit {
  id: string;
  name: string;
  kind: string;
  group?: string;
  source: "furniture" | "shrub" | "inside" | "tree" | "vehicle" | "person" | "animal" | "surface" | "building" | "art";
  radius: number;
  height: number;
  light?: Light;
  beam?: { lamp: string; front: number };
}

export interface Place extends Exhibit {
  x: number;
  y: number;
  labelY: number;
  viewY: number;
  viewTilt: number;
}

export interface Sign {
  name: string;
  x: number;
  y: number;
}

export interface ItemRow {
  name: string;
  sign: Sign;
  places: Place[];
}

export const layout = (catalog: readonly Exhibit[], origin: { x: number; y: number }): ItemRow[] => {
  const fallback = Math.max(
      0,
      groups.findIndex((group) => group.name === "Sites and other furniture"),
    ),
    assigned = Map.groupBy(catalog, (item) => {
      const row = groups.findIndex((group) =>
        item.group
          ? group.name === item.group
          : item.source === "shrub"
            ? group.shrubs
            : group.kinds.includes(item.kind),
      );
      return row < 0 ? fallback : row;
    });
  const distance = (item: Exhibit) => Math.max(spacing.viewGap, item.height * spacing.heightDistance);
  let north = origin.y - spacing.aisle;
  return groups.flatMap(({ name }, k) => {
    const items = assigned.get(k);
    if (!items?.length) return [];
    const chunks = Array.from({ length: Math.ceil(items.length / spacing.columns) }, (_, n) =>
      items.slice(n * spacing.columns, (n + 1) * spacing.columns),
    );
    const places: Place[] = [];
    for (const chunk of chunks) {
      const radius = Math.max(...chunk.map((item) => item.radius)),
        view = Math.max(...chunk.map(distance)),
        y = north + radius + Math.max(spacing.rowGap, view + spacing.gap);
      north = y + radius;
      let east = origin.x;
      for (const item of chunk) {
        const back = item.radius + distance(item),
          x = east + item.radius;
        east = x + item.radius + spacing.gap;
        places.push({
          ...item,
          x,
          y,
          labelY: y - item.radius - spacing.labelGap,
          viewY: y - back,
          viewTilt: Math.max(spacing.tilt, Math.atan2(item.height / 2 - spacing.eyeHeight, back)),
        });
      }
    }
    const mid = places.reduce((a, p) => a + p.x, 0) / places.length,
      front = Math.min(...places.map((p) => p.labelY));
    const row: ItemRow = { name, sign: { name, x: mid, y: front - spacing.signGap }, places };
    north += spacing.blockGap;
    return [row];
  });
};

export const nearestView = <T extends Place>(places: readonly T[], x: number, y: number): T | undefined =>
  places.reduce<T | undefined>((best, place) => {
    const far = Math.hypot(place.x - x, place.viewY - y);
    if (best && Math.hypot(best.x - x, best.viewY - y) <= far) return best;
    return place;
  }, undefined);
