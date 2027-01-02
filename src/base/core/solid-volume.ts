type Point = readonly [number, number];
export interface RoundFootprint {
  x: number;
  y: number;
  r: number;
}
type Circle = RoundFootprint & { kind: "circle" };
type Segment = { kind: "segment"; from: Point; to: Point; radius: number };
export interface BoxFootprint {
  x: number;
  y: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
}
type Rectangle = BoxFootprint & { kind: "box" };
type Footprint = Circle | Segment | Rectangle | { kind: "shape"; contains: (x: number, y: number) => boolean };

export interface Span {
  top: number;
  bottom: number;
}
export const NOTHING: Span = { bottom: Infinity, top: -Infinity };
interface Traits {
  blocks: boolean;
  stand: boolean;
}
export type SolidVolume = Span & Traits & { footprint: Footprint };
export type Solid =
  SolidVolume | (Traits & { footprint: { kind: "sample"; at: (x: number, y: number, feet?: number) => Span | null } });
export type SolidSegment = Span & Traits & { footprint: Segment };

export const segmentSolid = (from: Point, to: Point, radius: number, span: Span): SolidSegment => ({
  footprint: { kind: "segment", from, to, radius },
  ...span,
  blocks: true,
  stand: false,
});

export const segmentPost = (solid: SolidSegment, x: number, y: number, reach: number) => {
  const { from, to, radius } = solid.footprint;
  if (
    !solid.blocks ||
    Math.max(from[0], to[0]) + reach <= x ||
    Math.min(from[0], to[0]) - reach >= x ||
    Math.max(from[1], to[1]) + reach <= y ||
    Math.min(from[1], to[1]) - reach >= y
  )
    return null;
  const [px, py] = nearestPoint(from, to, x, y);
  return Math.hypot(x - px, y - py) < reach ? { x: px, y: py, r: radius, span: solid, line: { from, to } } : null;
};

export interface Line {
  from: Point;
  to: Point;
}
export interface Piece {
  x: number;
  y: number;
  half: number;
  turn: number;
}
export const linePieces = ({ from, to }: Line, x: number, y: number, reach: number, most: number): Piece[] => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    long = Math.hypot(dx, dy),
    pieces = Math.max(1, Math.ceil(long / most)),
    half = long / pieces / 2,
    turn = Math.atan2(dy, dx);
  return Array.from({ length: pieces }, (_, k): Piece => {
    const t = (k + 0.5) / pieces;
    return { x: from[0] + dx * t, y: from[1] + dy * t, half, turn };
  }).filter((p) => Math.abs(p.x - x) < reach + half && Math.abs(p.y - y) < reach + half);
};

interface Probe {
  x: number;
  y: number;
  margin?: number;
  feet?: number;
  head?: number;
}

export const nearestPoint = ([ax, ay]: Point, [bx, by]: Point, x: number, y: number): Point => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + dx * t, ay + dy * t];
};

export const offSegment = (seg: ArrayLike<number>, x: number, y: number, at = 0): number => {
  const ax = seg[at],
    ay = seg[at + 1],
    bx = seg[at + 2],
    by = seg[at + 3],
    dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

export const boxClearances = (b: BoxFootprint, x: number, y: number, margin: number) => {
  const ox = x - b.x,
    oy = y - b.y,
    along = ox * b.dx + oy * b.dy,
    side = oy * b.dx - ox * b.dy,
    half = b.wide / 2 + margin,
    to = b.front + margin,
    from = b.rear - margin;
  if (along >= to || along <= from || Math.abs(side) >= half) return null;
  return { along, side, half, to, from };
};

export const roundClearance = (round: RoundFootprint, x: number, y: number, margin: number) => {
  const dx = x - round.x,
    dy = y - round.y,
    far = Math.hypot(dx, dy),
    reach = round.r + margin;
  return { dx, dy, far, reach, inside: far < reach };
};

const contains = (footprint: Footprint, { x, y, margin = 0 }: Probe): boolean => {
  if (footprint.kind === "shape") return footprint.contains(x, y);
  if (footprint.kind === "box") return boxClearances(footprint, x, y, margin) !== null;
  if (footprint.kind === "circle") return roundClearance(footprint, x, y, margin).inside;
  const [a, b] = nearestPoint(footprint.from, footprint.to, x, y);
  return Math.hypot(x - a, y - b) <= footprint.radius + margin;
};

export const overlapsHeight = ({ top, bottom }: Span, feet: number, head = feet): boolean =>
  feet <= top && head >= bottom;

export const solidAt = (solid: Solid, probe: Probe) => {
  const { blocks, stand } = solid,
    span =
      "top" in solid
        ? contains(solid.footprint, probe)
          ? solid
          : null
        : solid.footprint.at(probe.x, probe.y, probe.feet);
  if (!span) return null;
  const { top, bottom } = span;
  return {
    top,
    bottom,
    blocks: blocks && overlapsHeight(span, probe.feet ?? -Infinity, probe.head ?? Infinity),
    standing: stand ? top : null,
  };
};

export const floorSurface = (height: (x: number, y: number, feet?: number) => number | null): Solid => ({
  footprint: {
    kind: "sample",
    at: (x, y, feet) => {
      const top = height(x, y, feet);
      return top === null ? null : { top, bottom: top };
    },
  },
  blocks: false,
  stand: true,
});
