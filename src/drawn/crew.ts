import { apart, boxOf, type Drawing, type Group, type Mark, type Paving } from "./places.ts";

export interface Hand {
  role: "draw" | "watch" | "parent";
  x: number;
  y: number;
  face: number;
  luck: number;
}
const REACH = 0.2,
  BODY = { w: 0.25, h: 0.36 },
  ELBOW = 0.95,
  BUSY = 0.55;
/** Children kneel at the edge of a drawing with the picture upright before them, first at the unfinished one; nobody kneels on somebody else's. A parent stands by, off the drawings. */
export const crewOf = ({ x, y, rank, marks }: Group, drawings: readonly Drawing[], { stone, free }: Paving): Hand[] => {
  if (rank > BUSY) return [];
  const luck = (k: number) => (rank * 7919 * (k + 1)) % 1,
    boxes = marks.map((m) => boxOf(m, drawings)),
    out: Hand[] = [],
    sort = (m: Mark) => drawings[m.which].sort,
    want = 2 + (luck(1) < 0.5 ? 1 : 0);
  const order = marks
    .map((m, k) => ({ m, box: boxes[k] }))
    .filter(({ m }) => sort(m) !== "stick" && sort(m) !== "scribble")
    .sort((a, b) => Number(sort(b.m) === "half") - Number(sort(a.m) === "half"));
  for (const { m, box } of order) {
    if (out.length >= want) break;
    for (const side of [0, 1, 3, 2]) {
      const turn = m.turn + (side * Math.PI) / 2,
        nx = Math.sin(turn),
        ny = -Math.cos(turn),
        deep = (side % 2 ? box.w : box.h) + REACH,
        slide = (side % 2 ? box.h : box.w) * (luck(side + out.length + 2) - 0.5),
        px = box.x + nx * deep + Math.cos(turn) * slide,
        py = box.y + ny * deep + Math.sin(turn) * slide;
      const body = { x: px + nx * BODY.h, y: py + ny * BODY.h, c: Math.cos(turn), s: Math.sin(turn), ...BODY };
      if (
        stone(body.x, body.y) < 0.1 ||
        !boxes.every((b) => apart(b, body, 0)) ||
        out.some((o) => Math.hypot(o.x - px, o.y - py) < ELBOW) ||
        !free(body.x, body.y, 0.3)
      )
        continue;
      out.push({
        role: out.length === 2 ? "watch" : "draw",
        x: px,
        y: py,
        face: Math.atan2(-ny, -nx),
        luck: luck(out.length + 9),
      });
      break;
    }
  }
  if (!out.length) return out;
  for (let k = 0; k < 24; k += 1) {
    const a = (luck(20) + k / 12) * Math.PI * 2,
      far = 1.4 + k * 0.06,
      px = out[0].x + Math.cos(a) * far,
      py = out[0].y + Math.sin(a) * far,
      body = { x: px, y: py, c: 1, s: 0, w: 0.25, h: 0.25 };
    if (
      stone(px, py) < -1 ||
      !boxes.every((b) => apart(b, body, 0)) ||
      out.some((o) => Math.hypot(o.x - px, o.y - py) < 1.1) ||
      !free(px, py, 0.35)
    )
      continue;
    out.push({ role: "parent", x: px, y: py, face: Math.atan2(out[0].y - py, out[0].x - px), luck: luck(31) });
    break;
  }
  return out;
};
