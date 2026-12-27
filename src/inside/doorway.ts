import type { Sign } from "./build";
import sizes from "./doors.json";
import { type Lane, spotOf } from "./lanes";
import type { Plate, Segment, Story } from "./plan";
import type { Shell, Spot, Tint } from "./shell";

const WHITE: Tint = [1, 1, 1],
  RISER = 0.155,
  RAIL = 1.05,
  UNDER = 0.2;
const FLAT: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
export interface Tones {
  floor: Tint;
  soft: Tint;
  dark: Tint;
  stone: Tint;
}
type Shells = Record<"tile" | "wall" | "frame" | "glass", Shell>;
/** The inner half of a street door: its bay of glass, and the ramp or stairs from the pavement to the floor. */
export const doorway = (
  { door, high, walled }: Lane,
  s: Story,
  { tile, wall, frame, glass }: Shells,
  { floor: FLOOR, soft: SOFT, dark: DARK, stone: STONE }: Tones,
): Sign => {
  const { street, run, half } = door,
    { open, front } = sizes,
    rise = s.floor - street,
    at = (side: number, out: number, z: number): Spot => [...spotOf(door, side, out), z],
    cross = (from: number, to: number, out: number): Segment => [...spotOf(door, from, out), ...spotOf(door, to, out)];
  const area = (side: number, from: number, to: number): Plate => ({
    outer: [spotOf(door, -side, from), spotOf(door, side, from), spotOf(door, side, to), spotOf(door, -side, to)],
    holes: [],
  });
  tile.plate(area(half, 0, front), street, true, FLOOR);
  wall.plate(area(half, 0, front), street + high, false, SOFT);
  if (rise > 1) {
    const n = Math.round(rise / RISER),
      deep = run / n;
    wall.quad(
      [
        at(-open, front, street - UNDER),
        at(open, front, street - UNDER),
        at(open, 0, street - UNDER),
        at(-open, 0, street - UNDER),
      ],
      FLAT,
      SOFT,
    );
    wall.quad(
      [
        at(-open, 0, street - UNDER),
        at(open, 0, street - UNDER),
        at(open, -run, s.floor - UNDER),
        at(-open, -run, s.floor - UNDER),
      ],
      FLAT,
      SOFT,
    );
    for (let k = 0; k < n; k += 1) {
      const z = street + (rise * (k + 1)) / n,
        near = -k * deep,
        far = -(k + 1) * deep;
      wall.quad(
        [at(-open, near, z - rise / n), at(open, near, z - rise / n), at(open, near, z), at(-open, near, z)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [0.8, 0.78, 0.74],
      );
      tile.plate(area(open, near, far), z, true, FLOOR);
    }
  } else {
    const [a, b, c, d] = [at(open, 0, street), at(-open, 0, street), at(-open, -run, s.floor), at(open, -run, s.floor)];
    tile.quad(
      [a, b, c, d],
      [a, b, c, d].map(([x, y]) => [x, y]),
      FLOOR,
    );
  }
  for (const side of [-1, 1]) {
    const edge: Segment = [...spotOf(door, side * open, 0), ...spotOf(door, side * open, -run)],
      low = Math.min(street, s.floor),
      top = Math.max(street, s.floor);
    if (walled) {
      wall.quad(
        [
          at(side * open, 0, street - UNDER),
          at(side * open, -run, s.floor - UNDER),
          at(side * open, -run, s.floor),
          at(side * open, 0, s.floor),
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        STONE,
      );
      const from = rise > 0 ? s.floor : street,
        lift = rise > 0 ? 0 : rise;
      glass.quad(
        [
          at(side * open, 0, from),
          at(side * open, -run, from + lift),
          at(side * open, -run, from + lift + RAIL),
          at(side * open, 0, from + RAIL),
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        WHITE,
      );
      frame.box(edge, from + RAIL, from + RAIL + 0.06, 0.09, DARK, 0, 1, lift);
    }
    if (top - low > 0.03) wall.wall(cross(side * open, side * half, 0), low, top, STONE, false);
    frame.box(cross(side * open, side * half, 0), top, top + 0.45, 0.3, STONE);
    wall.wall(
      [...spotOf(door, side * half, 0), ...spotOf(door, side * half, front)],
      street,
      street + high,
      SOFT,
      false,
    );
  }
  wall.plate(area(half, 0.05, -0.4), s.ceiling - 0.004, false, SOFT);
  for (const [a, b] of [
    [-half, -open],
    [open, half],
  ])
    tile.plate(
      {
        outer: [spotOf(door, a, 0.05), spotOf(door, b, 0.05), spotOf(door, b, -0.4), spotOf(door, a, -0.4)],
        holes: [],
      },
      s.floor - 0.004,
      true,
      FLOOR,
    );
  if (s.ceiling > street + high) wall.wall(cross(-half, half, 0), street + high, s.ceiling, SOFT, false);
  const sign = cross(-1.7, 1.7, -0.7);
  frame.box(sign, s.ceiling - 0.62, s.ceiling - 0.12, 0.08, [0.05, 0.22, 0.13]);
  return {
    seg: sign,
    out: [-door.out[0], -door.out[1]],
    at: spotOf(door, 0, -0.7),
    low: s.ceiling - 0.66,
    high: s.ceiling - 0.14,
    room: 3.2,
    name: door.to,
    kind: "door",
  };
};
