import table from "./apron.json" with { type: "json" };

export type Kind = "stairs" | "belt" | "truck" | "power" | "train" | "chock" | "cone";
export interface Berth {
  x: number;
  y: number;
  turn: number;
  long: number;
  span: number;
  wheels?: { nose: number; main: readonly number[] };
}
export interface Item {
  kind: Kind;
  x: number;
  y: number;
  turn: number;
  long: number;
  wide: number;
}
export interface Surroundings {
  bridges: readonly (readonly number[])[];
  walls: readonly (readonly (readonly number[])[])[];
  lines: readonly (readonly number[])[];
}
interface Row {
  kind: Kind;
  long: number;
  wide: number;
  open?: boolean;
  under?: boolean;
  wheel?: "nose" | "left" | "right";
  spots: number[][];
}
const BODY = 2.2,
  WING = 0.9,
  ROOT = 1.7,
  SWEPT = 0.18,
  BRIDGE = 2.2,
  LINE = 0.4,
  FINE = 0.6,
  DOCKS = 6;
const offLine = (x: number, y: number, [ax, ay, bx, by]: readonly number[]): number => {
  const dx = bx - ax,
    dy = by - ay,
    k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - k * dx, y - ay - k * dy);
};
const inside = (x: number, y: number, rim: readonly (readonly number[])[]): boolean =>
  rim.reduce((in_, [ax, ay], k) => {
    const [bx, by] = rim[(k + 1) % rim.length];
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !in_ : in_;
  }, false);
const local = (b: Berth, x: number, y: number): [number, number] => {
  const c = Math.cos(b.turn),
    s = Math.sin(b.turn);
  return [(x - b.x) * c + (y - b.y) * s, (y - b.y) * c - (x - b.x) * s];
};
export const onPlane = (b: Berth, x: number, y: number): boolean => {
  const [ahead, aside] = local(b, x, y),
    half = b.long / 2;
  return (
    offLine(ahead, aside, [-half - 1, 0, half + 1, 0]) < BODY ||
    offLine(ahead, Math.abs(aside), [b.long * SWEPT, ROOT, -b.long * SWEPT, b.span / 2]) < WING
  );
};
export const bridged = (b: Berth, bridges: Surroundings["bridges"]): boolean =>
  bridges.some(
    ([ax, ay, bx, by]) => Math.min(Math.hypot(ax - b.x, ay - b.y), Math.hypot(bx - b.x, by - b.y)) < b.long / 2 + DOCKS,
  );
export const covered = ({ x, y, turn, long, wide }: Item): [number, number][] => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    m = Math.ceil(long / FINE),
    n = Math.ceil(wide / FINE);
  return Array.from({ length: (m + 1) * (n + 1) }, (_, k) => {
    const a = (Math.floor(k / (n + 1)) / m - 0.5) * long,
      l = ((k % (n + 1)) / n - 0.5) * wide;
    return [x + c * a - s * l, y + s * a + c * l];
  });
};
export const overlaps = (a: Item, b: Item): boolean => {
  const within = (it: Item, x: number, y: number): boolean => {
    const [ahead, aside] = local({ ...it, span: it.wide }, x, y);
    return Math.abs(ahead) < it.long / 2 + 0.2 && Math.abs(aside) < it.wide / 2 + 0.2;
  };
  return covered(a).some(([x, y]) => within(b, x, y)) || covered(b).some(([x, y]) => within(a, x, y));
};
const blocked = (item: Item, under: boolean, berths: readonly Berth[], around: Surroundings): boolean =>
  covered(item).some(
    ([x, y]) =>
      (!under && berths.some((b) => onPlane(b, x, y))) ||
      around.bridges.some((b) => offLine(x, y, b) < BRIDGE) ||
      around.walls.some((w) => inside(x, y, w)) ||
      (!under && around.lines.some((l) => offLine(x, y, l) < LINE)),
  );
const beside = ({ nose, main: [ahead, aside] }: NonNullable<Berth["wheels"]>, wheel: string): number[] =>
  wheel === "nose" ? [nose, 0] : [ahead, wheel === "left" ? aside : -aside];
const placed = (b: Berth, row: Row, [share, metres, across, off, turn]: number[]): Item => {
  const c = Math.cos(b.turn),
    s = Math.sin(b.turn),
    [ahead, aside] =
      row.wheel && b.wheels ? beside(b.wheels, row.wheel) : [share * b.long + metres, across * b.span + off];
  return {
    kind: row.kind,
    x: b.x + c * ahead - s * aside,
    y: b.y + s * ahead + c * aside,
    turn: b.turn + (turn * Math.PI) / 180,
    long: row.long,
    wide: row.wide,
  };
};
export const apron = (berths: readonly Berth[], around: Surroundings): Item[] => {
  const out: Item[] = [];
  for (const b of berths) {
    const docked = bridged(b, around.bridges);
    for (const row of table.rows as Row[]) {
      if (row.open && docked) continue;
      const free = row.spots
        .map((spot) => placed(b, row, spot))
        .find((item) => !blocked(item, row.under ?? false, berths, around) && !out.some((o) => overlaps(o, item)));
      if (free) out.push(free);
    }
  }
  return out;
};
