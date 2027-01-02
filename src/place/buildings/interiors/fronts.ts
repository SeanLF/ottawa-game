import { beneath, type Lanes, spotOf } from "./doorway-lanes.ts";
import { closing, on, type Point, type Room, type Segment, type Story } from "./plan.ts";
import type { Look } from "./style.ts";
import type { Shell, Tint } from "./triangle-buffer.ts";

export const HEAD = 2.85;
type Front = Look["front"];
export const outward = (r: Room, [ax, ay, bx, by]: Segment): Point => {
  const l = Math.hypot(bx - ax, by - ay) || 1,
    n: Point = [(by - ay) / l, -(bx - ax) / l],
    mx = (ax + bx) / 2,
    my = (ay + by) / 2;
  return on(r.floor, mx + n[0] * 0.25, my + n[1] * 0.25) ? [-n[0], -n[1]] : n;
};
export const standing = (s: Story, { all }: Pick<Lanes, "all">, wall: Shell): ((w: Segment, tint: Tint) => void) => {
  const stairs = all.map((l) => l.door).filter((d) => d.level === s.level + 1 && d.street < s.ceiling);
  return (w, tint) => {
    for (const p of beneath(w, s.ceiling, stairs)) wall.wall(p.seg, s.floor, p.top, tint);
  };
};
export const joined = (s: Story, { all }: Pick<Lanes, "all">): Segment[] => [
  ...s.walls,
  ...closing(
    [...s.walls, ...s.rooms.flatMap((r) => r.front)],
    all
      .map((l) => l.door)
      .filter((d) => d.level === s.level)
      .flatMap((d) => [spotOf(d, -d.half, 0), spotOf(d, d.half, 0)]),
  ),
];
export const glazed = (
  { glass, frame }: Record<"glass" | "frame", Shell>,
  w: Segment,
  floor: number,
  front: Front,
): void => {
  glass.wall(w, floor + front.base, floor + HEAD, [1, 1, 1], false);
  frame.box(w, floor, floor + front.base, 0.12, front.frame);
  const l = Math.hypot(w[2] - w[0], w[3] - w[1]),
    n = Math.max(1, Math.round(l / front.every));
  for (let q = 0; q <= n; q += 1) {
    const u = q / n,
      e = front.post / Math.max(l, 0.1);
    frame.box(w, floor + front.base, floor + HEAD, 0.11, front.frame, Math.max(0, u - e), Math.min(1, u + e));
  }
};
export const headed = (
  frame: Shell,
  w: Segment,
  { floor, ceiling }: Pick<Story, "floor" | "ceiling">,
  { front, out: [nx, ny], face }: { front: Front; out: Point; face: Tint },
): void => {
  const d = front.deep / 2;
  frame.box(w, floor + HEAD - 0.06, floor + HEAD, 0.12, front.frame);
  frame.box(
    [w[0] + nx * d, w[1] + ny * d, w[2] + nx * d, w[3] + ny * d],
    floor + HEAD,
    ceiling,
    0.14 + front.deep,
    face,
  );
};
