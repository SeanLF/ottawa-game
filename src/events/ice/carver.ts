/** What the carver learns: a lesson of its own, so that nobody loads it who never comes to the ice. */
export const CARVER = { lesson: "carver-1", does: "carves", frames: 48, fps: 14 } as const;
const soft = (t: number): number => t * t * (3 - 2 * t);
/** How far back the mallet is at a share of the round: 0 when it touches the chisel, 1 when it is furthest away. Three strokes, then a pause to look. */
export const swung = (share: number): number => {
  const u = (share - Math.floor(share)) * 4,
    t = u - Math.floor(u);
  return u >= 3 ? 0.35 * Math.sin(t * Math.PI) : t < 0.62 ? soft(t / 0.62) : 1 - soft((t - 0.62) / 0.38) ** 2;
};
