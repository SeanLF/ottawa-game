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
  source:
    | "furniture"
    | "shrub"
    | "inside"
    | "tree"
    | "vehicle"
    | "person"
    | "animal"
    | "surface"
    | "building"
    | "art"
    | "event"
    | "station";
  radius: number;
  height: number;
  wide?: number;
  deep?: number;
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

const wideOf = (item: Exhibit): number => item.wide ?? item.radius * 2,
  deepOf = (item: Exhibit): number => item.deep ?? item.radius * 2,
  shelfWidth = (shelf: readonly Exhibit[]): number =>
    shelf.reduce((sum, item) => sum + wideOf(item), 0) + (shelf.length - 1) * spacing.gap;
const shelves = (items: readonly Exhibit[]): Exhibit[][] => {
  const room = items.reduce((sum, item) => sum + (wideOf(item) + spacing.gap) * (deepOf(item) + spacing.rowGap), 0),
    width = Math.max(spacing.shelf, Math.sqrt(room) * spacing.broad),
    out: Exhibit[][] = [];
  for (const item of [...items].sort((a, b) => deepOf(a) - deepOf(b))) {
    const last = out.at(-1);
    if (last && shelfWidth([...last, item]) <= width) last.push(item);
    else out.push([item]);
  }
  return out;
};
const distance = (item: Exhibit): number => Math.max(spacing.viewGap, item.height * spacing.heightDistance);
interface Block {
  row: ItemRow;
  wide: number;
  deep: number;
}
const blockOf = (name: string, items: readonly Exhibit[]): Block => {
  const places: Place[] = [],
    all = shelves(items);
  let north = 0;
  for (const shelf of all) {
    const half = Math.max(...shelf.map(deepOf)) / 2,
      view = Math.max(...shelf.map(distance)),
      y = north + half + Math.max(spacing.rowGap, view + spacing.gap);
    north = y + half;
    let east = 0;
    for (const item of shelf) {
      const front = deepOf(item) / 2,
        back = front + distance(item),
        x = east + wideOf(item) / 2;
      east = x + wideOf(item) / 2 + spacing.gap;
      places.push({
        ...item,
        x,
        y,
        labelY: y - front - spacing.labelGap,
        viewY: y - back,
        viewTilt: Math.max(spacing.tilt, Math.atan2(item.height / 2 - spacing.eyeHeight, back)),
      });
    }
  }
  const wide = Math.max(...all.map(shelfWidth)),
    front = Math.min(...places.map((p) => p.labelY));
  return { row: { name, sign: { name, x: wide / 2, y: front - spacing.signGap }, places }, wide, deep: north };
};
const moved = ({ name, sign, places }: ItemRow, x: number, y: number): ItemRow => ({
  name,
  sign: { ...sign, x: sign.x + x, y: sign.y + y },
  places: places.map((p) => ({ ...p, x: p.x + x, y: p.y + y, labelY: p.labelY + y, viewY: p.viewY + y })),
});
const streets = (blocks: readonly Block[], origin: { x: number; y: number }): ItemRow[] => {
  const lines: Block[][] = [];
  for (const block of blocks) {
    const last = lines.at(-1),
      taken = last?.reduce((sum, one) => sum + one.wide + spacing.aisle, 0) ?? 0;
    if (last && taken + block.wide <= spacing.street) last.push(block);
    else lines.push([block]);
  }
  let north = origin.y - spacing.aisle;
  return lines.flatMap((line) => {
    let east = origin.x;
    const rows = line.map(({ row, wide }) => {
      const at = moved(row, east, north);
      east += wide + spacing.aisle;
      return at;
    });
    north += Math.max(...line.map(({ deep }) => deep)) + spacing.blockGap;
    return rows;
  });
};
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
  const blocks = groups.flatMap(({ name }, k) => {
    const items = assigned.get(k);
    return items?.length ? [blockOf(name, items)] : [];
  });
  return streets(blocks, origin);
};

export const nearestView = <T extends Place>(places: readonly T[], x: number, y: number): T | undefined =>
  places.reduce<T | undefined>((best, place) => {
    const far = Math.hypot(place.x - x, place.viewY - y);
    if (best && Math.hypot(best.x - x, best.viewY - y) <= far) return best;
    return place;
  }, undefined);
