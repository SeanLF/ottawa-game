import type { Label, Room, Story } from "./plan";
import type { Shell, Tint } from "./shell";
import type { Sign } from "./build";
import type { Look } from "./style";
import type { Fitted } from "./washrooms";

const UNDER = 0.35,
  POST = 0.09,
  THICK = 0.16,
  LINTEL = 0.1,
  RIM = 0.035,
  HEAD = 2.8,
  SILVER: Tint = [0.9, 0.93, 0.94];
/** The tiled walls of a washroom, the timber round its open doorways, and its mirrors. */
export const tiled = (
  r: Room,
  { ways, high, mirrors, mirror: [low, top] }: Fitted,
  s: Story,
  { wall, back }: Look,
  wood: Tint,
  { glaze, frame, mirror }: Record<"glaze" | "frame" | "mirror", Shell>,
): void => {
  const under = s.ceiling - UNDER;
  for (const w of r.solid) {
    glaze.wall(w, s.floor, under, wall);
    frame.box(w, s.floor, s.floor + 0.09, 0.03, back);
  }
  for (const w of ways) {
    const share = POST / Math.hypot(w[2] - w[0], w[3] - w[1]);
    glaze.wall(w, s.floor + high, under, wall, false);
    for (const [from, to] of [
      [0, share],
      [1 - share, 1],
    ])
      frame.box(w, s.floor, s.floor + high, THICK, wood, from, to);
    frame.box(w, s.floor + high - LINTEL, s.floor + high, THICK, wood);
  }
  if (r.door) {
    const share = POST / Math.hypot(r.door[2] - r.door[0], r.door[3] - r.door[1]);
    for (const [from, to] of [
      [0, share],
      [1 - share, 1],
    ])
      frame.box(r.door, s.floor, s.floor + HEAD, THICK * 1.5, wood, from, to);
  }
  for (const w of mirrors) {
    frame.box(w, s.floor + low - RIM, s.floor + low, 0.05, wood);
    frame.box(w, s.floor + top, s.floor + top + RIM, 0.05, wood);
    mirror.wall(w, s.floor + low, s.floor + top, SILVER, false);
  }
};
/** A board with words on it. */
export const board = ({ seg, out, low, high, name, size }: Label, floor: number, dark: Tint, frame: Shell): Sign => {
  frame.box(seg, floor + low, floor + high, 0.05, dark);
  return {
    seg,
    out,
    at: [(seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2],
    low: floor + low,
    high: floor + high,
    room: Math.hypot(seg[2] - seg[0], seg[3] - seg[1]),
    name,
    kind: "",
    plain: true,
    lift: -0.05,
    size,
  };
};
