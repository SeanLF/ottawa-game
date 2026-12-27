import rules from "./rules.json" with { type: "json" };

/** Outside steps of a landmark as src/steps/find.mjs writes them: in cells of rules.cell metres from the corner `at`, turned by so many degrees. */
export interface Row {
  name: string;
  file: string;
  own: number | null;
  up: number;
  at: number[];
  turn: number /** Across, along, how many cells wide, how many long, height in metres. */;
  treads: number[][] /** From, to, base and the height over it. */;
  walls: number[][] /** Cells of the house on the map that the steps lie on, and the same with a strip round them. */;
  room: number[][];
  open: number[][];
}
export type Spot = [x: number, y: number];
export interface Steps {
  /** The floor under a place, or null beside the steps. */ top: (
    x: number,
    y: number,
  ) => number | null /** The box round all of it, closed. */;
  ring: Spot[] /** Walls as the player meets them. */;
  edges: Float32Array /** Closed outlines of [x, y, x, y ...] on the house, see Row. */;
  room: number[][];
  open: number[][];
  middle: Spot;
  reach: number;
}
const { cell, lip, step } = rules;

export const laid = ({ at, turn, treads, walls, room, open }: Row): Steps => {
  const c = Math.cos((turn * Math.PI) / 180),
    s = Math.sin((turn * Math.PI) / 180),
    place = (a: number, b: number): Spot => [at[0] + (a * c - b * s) * cell, at[1] + (a * s + b * c) * cell];
  const x0 = Math.min(...treads.map((t) => t[0])),
    y0 = Math.min(...treads.map((t) => t[1])),
    x1 = Math.max(...treads.map((t) => t[0] + t[2])),
    y1 = Math.max(...treads.map((t) => t[1] + t[3])),
    wide = x1 - x0,
    floor = new Float32Array(wide * (y1 - y0)).fill(NaN);
  for (const [a, b, w, h, z] of treads)
    for (let j = b; j < b + h; j += 1) floor.fill(z, (j - y0) * wide + a - x0, (j - y0) * wide + a - x0 + w);
  const one = (a: number, b: number): number =>
      a < x0 || b < y0 || a >= x1 || b >= y1 ? NaN : floor[(Math.floor(b) - y0) * wide + Math.floor(a) - x0],
    round = [
      [lip, 0],
      [-lip, 0],
      [0, lip],
      [0, -lip],
    ].map(([a, b]) => [a / cell, b / cell]);
  const top = (x: number, y: number): number | null => {
    const u = (x - at[0]) / cell,
      v = (y - at[1]) / cell,
      a = u * c + v * s,
      b = v * c - u * s,
      z = one(a, b);
    if (Number.isNaN(z)) return null;
    const all = [z, ...round.map(([p, q]) => one(a + p, b + q)).filter((w) => Math.abs(w - z) <= step)];
    return all.reduce((p, q) => p + q, 0) / all.length;
  };
  const box = (a: number, b: number, w: number, h: number): Spot[] => [
    place(a, b),
    place(a + w, b),
    place(a + w, b + h),
    place(a, b + h),
    place(a, b),
  ];
  const outline = ([a, b, w, h]: number[]): number[] => box(a, b, w, h).flat();
  return {
    top,
    ring: box(x0, y0, wide, y1 - y0),
    edges: Float32Array.from(
      walls.flatMap(([ax, ay, bx, by, z, high]) => [...place(ax, ay), ...place(bx, by), 0.01, high, z, -1]),
    ),
    room: room.map(outline),
    open: open.map(outline),
    middle: place((x0 + x1) / 2, (y0 + y1) / 2),
    reach: (Math.hypot(wide, y1 - y0) / 2) * cell,
  };
};
/** Whether an outline that keeps people out stands on the steps: then it gives way to the walls of the steps. */
export const under = ({ top }: Steps, ring: readonly Spot[]): boolean => {
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]),
    inside = (x: number, y: number): boolean =>
      ring.reduce((odd, [ax, ay], k) => {
        const [bx, by] = ring[(k + 1) % ring.length];
        return ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd;
      }, false);
  let all = 0,
    on = 0;
  for (let x = Math.min(...xs) + cell; x < Math.max(...xs); x += cell * 2)
    for (let y = Math.min(...ys) + cell; y < Math.max(...ys); y += cell * 2)
      if (inside(x, y)) {
        all += 1;
        if (top(x, y) !== null) on += 1;
      }
  return on > all / 4;
};
