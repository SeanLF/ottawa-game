import data from "./items.json" with { type: "json" };

const { groups, spacing } = data;

export interface Exhibit {
  id: string;
  name: string;
  kind: string;
  group?: string;
  source: "furniture" | "shrub" | "inside" | "tree" | "vehicle";
  radius: number;
  height: number;
}

export interface Place extends Exhibit {
  x: number;
  y: number;
  labelY: number;
  viewY: number;
  viewTilt: number;
}

export const layout = (catalog: readonly Exhibit[], origin: { x: number; y: number }) => {
  const assigned = Map.groupBy(catalog, (item) => {
    const row = groups.findIndex((group) =>
      item.group ? group.name === item.group : item.source === "shrub" ? group.shrubs : group.kinds.includes(item.kind),
    );
    return row < 0 ? groups.length - 1 : row;
  });
  const distance = (item: Exhibit) => Math.max(spacing.viewGap, item.height * spacing.heightDistance);
  let north = origin.y - spacing.aisle;
  return groups.flatMap(({ name }, k) => {
    const items = assigned.get(k);
    if (!items?.length) return [];
    const radius = Math.max(...items.map((item) => item.radius)),
      view = Math.max(...items.map(distance)),
      y = north + radius + Math.max(spacing.aisle, view + spacing.gap);
    north = y + radius;
    let east = origin.x;
    const places = items.map((item): Place => {
      const x = east + item.radius,
        back = item.radius + distance(item);
      east = x + item.radius + spacing.gap;
      return {
        ...item,
        x,
        y,
        labelY: y - item.radius - spacing.labelGap,
        viewY: y - back,
        viewTilt: Math.max(spacing.tilt, Math.atan2(item.height / 2 - spacing.eyeHeight, back)),
      };
    });
    return [{ name, places }];
  });
};

export type ItemRow = ReturnType<typeof layout>[number];
