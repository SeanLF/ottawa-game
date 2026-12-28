type Point = readonly [number, number];
type Circle = { kind: "circle"; x: number; y: number; r: number };
type Segment = { kind: "segment"; from: Point; to: Point; radius: number };
type Rectangle = {
  kind: "box";
  x: number;
  y: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
};
type Footprint = Circle | Segment | Rectangle;

export interface Span {
  top: number;
  bottom: number;
}
interface Traits {
  blocks: boolean;
  stand: boolean;
}
export type Solid = Traits & ((Span & { footprint: Footprint }) | { footprint: (x: number, y: number) => Span | null });
export type SolidSegment = Span & Traits & { footprint: Segment };

export const segmentPost = (solid: SolidSegment, x: number, y: number, reach: number) => {
  const { from, to, radius } = solid.footprint,
    [px, py] = nearestPoint(from, to, x, y);
  return solid.blocks && Math.hypot(x - px, y - py) < reach ? { x: px, y: py, r: radius, span: solid } : null;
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

export const boxClearances = (b: Omit<Rectangle, "kind">, x: number, y: number, margin: number) => {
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

const contains = (footprint: Footprint, { x, y, margin = 0 }: Probe): boolean => {
  if (footprint.kind === "box") return boxClearances(footprint, x, y, margin) !== null;
  if (footprint.kind === "circle") return Math.hypot(x - footprint.x, y - footprint.y) < footprint.r + margin;
  const [a, b] = nearestPoint(footprint.from, footprint.to, x, y);
  return Math.hypot(x - a, y - b) <= footprint.radius + margin;
};

export const overlapsHeight = ({ top, bottom }: Span, feet: number, head = feet): boolean =>
  feet <= top && head >= bottom;

export const solidAt = (solid: Solid, probe: Probe) => {
  const { blocks, stand } = solid,
    span = "top" in solid ? (contains(solid.footprint, probe) ? solid : null) : solid.footprint(probe.x, probe.y);
  if (!span) return null;
  const { top, bottom } = span;
  return {
    top,
    bottom,
    blocks: blocks && overlapsHeight(span, probe.feet ?? -Infinity, probe.head ?? Infinity),
    standing: stand ? top : null,
  };
};

export const floorSurface = (height: (x: number, y: number) => number | null): Solid => ({
  footprint: (x, y) => {
    const top = height(x, y);
    return top === null ? null : { top, bottom: top };
  },
  blocks: false,
  stand: true,
});
