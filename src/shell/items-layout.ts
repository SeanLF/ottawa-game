import type { Light } from "../design/item-kind.ts";
import data from "./items.json" with { type: "json" };

const { groups, sides, spacing } = data as unknown as {
  groups: string[];
  sides: string[][];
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
    | "sport"
    | "air"
    | "rides"
    | "station"
    | "candidate";
  radius: number;
  height: number;
  wide?: number;
  deep?: number;
  light?: Light;
  beam?: {
    lamp: string;
    front: number;
    rear?: number;
    wide?: number;
    model?: string;
    lensShift?: number;
    beacons?: [number, number, number][];
  };
}

export interface Place extends Exhibit {
  x: number;
  y: number;
  turn: number;
  labelX: number;
  labelY: number;
  viewX: number;
  viewY: number;
  viewTilt: number;
}

export interface Sign {
  name: string;
  x: number;
  y: number;
}

export interface Floor {
  x: number;
  y: number;
  wide: number;
  deep: number;
}

export interface ItemRow {
  name: string;
  sign: Sign;
  floor?: Floor;
  places: Place[];
}

type Point = { x: number; y: number };
type Strip = { places: Place[]; signs: Sign[]; floors: (Floor & { name: string })[] };

export const UNSORTED = "Unsorted";
const wideOf = (item: Exhibit): number => item.wide ?? item.radius * 2,
  deepOf = (item: Exhibit): number => item.deep ?? item.radius * 2,
  sizeOf = (item: Exhibit): number => Math.max(wideOf(item), deepOf(item), item.height),
  frontOf = (item: Exhibit): number =>
    Math.min(spacing.frontMost, Math.max(spacing.viewGap, item.height * spacing.heightDistance)),
  gapOf = (item: Exhibit): number =>
    Math.min(spacing.frontMost, Math.max(spacing.gap, item.height * spacing.heightGap)),
  lengthOf = (item: Exhibit): number => wideOf(item) + gapOf(item),
  depthOf = (item: Exhibit): number => deepOf(item) + frontOf(item) + gapOf(item),
  most = (items: readonly Exhibit[], of: (item: Exhibit) => number): number => Math.max(0, ...items.map(of)),
  total = (items: readonly Exhibit[], of: (item: Exhibit) => number): number =>
    items.reduce((sum, item) => sum + of(item), 0),
  placed = (item: Exhibit, x: number, viewY: number): Place => {
    const front = frontOf(item),
      face = viewY + front;
    return {
      ...item,
      turn: 0,
      x,
      y: face + deepOf(item) / 2,
      labelX: x,
      labelY: face - spacing.labelGap * front,
      viewX: x,
      viewY,
      viewTilt: Math.max(spacing.tilt, Math.atan2(item.height / 2 - spacing.eyeHeight, front + deepOf(item) / 2)),
    };
  };

const filled = (items: readonly Exhibit[], room: number): Exhibit[][] => {
  const rows: Exhibit[][] = [];
  let left = 0;
  for (const item of items) {
    if (!rows.length || lengthOf(item) > left) {
      rows.push([]);
      left = room;
    }
    rows.at(-1)!.push(item);
    left -= lengthOf(item);
  }
  return rows;
};
const inRow = (row: readonly Exhibit[], x: number, y: number): Place[] => {
  let at = x - total(row, lengthOf) / 2;
  return row.map((item) => {
    at += lengthOf(item);
    return placed(item, at - lengthOf(item) / 2, y);
  });
};

interface Column {
  name: string;
  wide: number;
  rows: Exhibit[][];
}
const columnOf = (name: string, items: readonly Exhibit[], deep: number): Column => {
  const short = items.toSorted((a, b) => Math.round(a.height) - Math.round(b.height)),
    all = total(short, lengthOf);
  let wide = most(short, lengthOf),
    rows = filled(short, wide);
  while (rows.reduce((sum, row) => sum + most(row, depthOf), 0) > deep && wide < all)
    rows = filled(short, (wide = Math.min(all, wide + 0.5)));
  return { name, wide: Math.max(...rows.map((row) => total(row, lengthOf))), rows };
};
const lengthsOf = (columns: readonly Column[]): number =>
  columns.reduce((sum, { wide }) => sum + wide + spacing.aisle, 0);

const near = (small: ReadonlyMap<string, readonly Exhibit[]>): { deep: number; strips: Strip[] } => {
  const half = spacing.start,
    columnsAt = (deep: number) =>
      sides.map((names) => names.flatMap((name) => (small.has(name) ? [columnOf(name, small.get(name)!, deep)] : [])));
  let deep = Math.max(0, ...[...small.values()].map((items) => most(items, depthOf))),
    columns = columnsAt(deep);
  while (columns.some((side) => lengthsOf(side) > 2 * half + deep)) columns = columnsAt((deep += 1));
  const strips = columns.map((side): Strip => {
    let at = Math.max(-half, -lengthsOf(side) / 2);
    const strip: Strip = { places: [], signs: [], floors: [] };
    for (const { name, wide, rows } of side) {
      const x = at + (wide + spacing.aisle) / 2;
      let y = half + spacing.signGap;
      for (const row of rows) {
        strip.places.push(...inRow(row, x, y));
        y += most(row, depthOf);
      }
      strip.signs.push({ name, x, y: half });
      strip.floors.push({ name, x, y: (half + y) / 2, wide: wide + spacing.aisle / 2, deep: y - half });
      at += wide + spacing.aisle;
    }
    return strip;
  });
  return { deep: deep + spacing.signGap, strips };
};

const ringed = (items: readonly Exhibit[], half: number): { deep: number; rows: Exhibit[][] } => {
  const deep = most(items, depthOf),
    order = items.toSorted((a, b) => groups.indexOf(a.group ?? UNSORTED) - groups.indexOf(b.group ?? UNSORTED));
  return { deep, rows: filled(order, 2 * half + deep) };
};
const rings = (large: readonly Exhibit[], inner: number): Strip[] => {
  const strips = sides.map((): Strip => ({ places: [], signs: [], floors: [] }));
  let left = large.toSorted((a, b) => sizeOf(a) - sizeOf(b)),
    half = inner;
  while (left.length) {
    let many = 1;
    while (many < left.length && ringed(left.slice(0, many + 1), half).rows.length <= strips.length) many += 1;
    const { deep, rows } = ringed(left.slice(0, many), half),
      y = half;
    rows.forEach((row, k) => strips[k].places.push(...inRow(row, deep / 2, y)));
    left = left.slice(many);
    half += deep + spacing.aisle;
  }
  return strips;
};

const turned = ({ x, y }: Point, turn: number, origin: Point): Point => {
  const [a, b] = [
    [x, y],
    [-y, x],
    [-x, -y],
    [y, -x],
  ][turn];
  return { x: origin.x + a, y: origin.y + b };
};
const facing = (place: Place, turn: number, origin: Point): Place => {
  const at = turned(place, turn, origin),
    label = turned({ x: place.labelX, y: place.labelY }, turn, origin),
    view = turned({ x: place.viewX, y: place.viewY }, turn, origin);
  return { ...place, ...at, turn, labelX: label.x, labelY: label.y, viewX: view.x, viewY: view.y };
};

export const layout = (catalog: readonly Exhibit[], origin: Point): ItemRow[] => {
  const known = catalog.map((item) =>
      item.group && groups.includes(item.group) ? item : { ...item, group: UNSORTED },
    ),
    outside = (item: Exhibit): boolean => sizeOf(item) > spacing.alone || !sides.flat().includes(item.group!),
    small = Map.groupBy(
      known.filter((item) => !outside(item)),
      ({ group }) => group!,
    ),
    { deep, strips } = near(small),
    all = [strips, rings(known.filter(outside), spacing.start + deep + spacing.aisle)].flatMap((set) =>
      set.map(({ places, signs, floors }, turn) => ({
        places: places.map((place) => facing(place, turn, origin)),
        signs: signs.map((sign) => ({ ...sign, ...turned(sign, turn, origin) })),
        floors: floors.map((floor) => ({
          ...floor,
          ...turned(floor, turn, origin),
          ...(turn % 2 && { wide: floor.deep, deep: floor.wide }),
        })),
      })),
    ),
    places = Map.groupBy(
      all.flatMap((one) => one.places),
      ({ group }) => group!,
    ),
    signs = new Map(all.flatMap((one) => one.signs).map((sign) => [sign.name, sign])),
    floors = new Map(all.flatMap((one) => one.floors).map((floor) => [floor.name, floor]));
  return groups.flatMap((name) => {
    const own = places.get(name);
    if (!own) return [];
    const [{ viewX, viewY }] = own;
    return [{ name, places: own, sign: signs.get(name) ?? { name, x: viewX, y: viewY }, floor: floors.get(name) }];
  });
};

export const nearestView = <T extends Place>(places: readonly T[], x: number, y: number): T | undefined =>
  places.reduce<T | undefined>((best, place) => {
    const far = Math.hypot(place.viewX - x, place.viewY - y);
    if (best && Math.hypot(best.viewX - x, best.viewY - y) <= far) return best;
    return place;
  }, undefined);
