import potpack from "potpack";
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

interface Box {
  w: number;
  h: number;
  x: number;
  y: number;
}
interface Block extends Box {
  name: string;
  places: Place[];
}

const wideOf = (item: Exhibit): number => item.wide ?? item.radius * 2,
  deepOf = (item: Exhibit): number => item.deep ?? item.radius * 2,
  frontOf = (item: Exhibit): number =>
    Math.min(spacing.frontMost, Math.max(spacing.viewGap, item.height * spacing.heightDistance)),
  placed = (item: Exhibit, east: number, north: number): Place => {
    const half = deepOf(item) / 2,
      back = half + frontOf(item),
      x = east + wideOf(item) / 2,
      y = north + back;
    return {
      ...item,
      x,
      y,
      labelY: y - half - spacing.labelGap,
      viewY: y - back,
      viewTilt: Math.max(spacing.tilt, Math.atan2(item.height / 2 - spacing.eyeHeight, back)),
    };
  };
const blockOf = (name: string, items: readonly Exhibit[]): Block => {
  const boxes = items.map((item) => ({
      item,
      w: wideOf(item) + spacing.gap,
      h: deepOf(item) + frontOf(item) + spacing.gap,
      x: 0,
      y: 0,
    })),
    { w, h } = potpack(boxes);
  return { name, w, h, x: 0, y: 0, places: boxes.map(({ item, x, y }) => placed(item, x, y)) };
};
const beside = (at: number, room: number, own: number): number[] => [at, at + room - own],
  touching = ({ w, h }: Box, one: Box): Box[] => [
    ...beside(one.y, one.h, h).flatMap((y) => [one.x + one.w, one.x - w].map((x) => ({ x, y, w, h }))),
    ...beside(one.x, one.w, w).flatMap((x) => [one.y + one.h, one.y - h].map((y) => ({ x, y, w, h }))),
  ],
  apart = (a: Box, b: Box): boolean =>
    a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6,
  far = ({ x, y, w, h }: Box): number => Math.hypot(x + w / 2, y + h / 2);
const around = (blocks: readonly Block[], origin: { x: number; y: number }): Block[] => {
  const start = spacing.start,
    taken: Box[] = [{ x: -start / 2, y: -start / 2, w: start, h: start }];
  return blocks.map((block) => {
    const room = { ...block, w: block.w + spacing.aisle, h: block.h + spacing.aisle },
      spots = taken.flatMap((one) => touching(room, one)).sort((a, b) => far(a) - far(b)),
      spot = spots.find((one) => taken.every((other) => apart(one, other)));
    if (!spot) throw new Error(`no room for ${block.name}`);
    taken.push(spot);
    const x = origin.x + spot.x + spacing.aisle / 2,
      y = origin.y + spot.y + spacing.aisle / 2;
    return {
      ...block,
      x,
      y,
      places: block.places.map((p) => ({ ...p, x: p.x + x, y: p.y + y, labelY: p.labelY + y, viewY: p.viewY + y })),
    };
  });
};
const alone = (item: Exhibit): boolean => Math.max(wideOf(item), deepOf(item)) > spacing.alone,
  signed = (name: string, blocks: readonly Block[]): ItemRow => {
    const [{ x, y, w }] = blocks;
    return { name, sign: { name, x: x + w / 2, y: y - spacing.signGap }, places: blocks.flatMap((b) => b.places) };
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
    }),
    blocks = groups.flatMap(({ name }, k) => {
      const items = assigned.get(k) ?? [],
        small = items.filter((item) => !alone(item));
      return [
        ...(small.length ? [blockOf(name, small)] : []),
        ...items.filter(alone).map((item) => blockOf(name, [item])),
      ];
    }),
    stood = Map.groupBy(
      around(
        blocks.sort((a, b) => a.w * a.h - b.w * b.h),
        origin,
      ),
      ({ name }) => name,
    );
  return groups.flatMap(({ name }) => {
    const own = stood.get(name);
    return own ? [signed(name, own)] : [];
  });
};

export const nearestView = <T extends Place>(places: readonly T[], x: number, y: number): T | undefined =>
  places.reduce<T | undefined>((best, place) => {
    const far = Math.hypot(place.x - x, place.viewY - y);
    if (best && Math.hypot(best.x - x, best.viewY - y) <= far) return best;
    return place;
  }, undefined);
