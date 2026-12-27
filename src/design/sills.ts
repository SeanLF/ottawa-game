import type { Seat } from "../seats/places.ts";

/** The bench of the piece "Seat" in parts.ts, in its own space: three places on its top, near its front edge. */
const PLACES = [-1.02, -0.23, 0.56],
  TOP = 0.52,
  OUT = 0.35;
/** Where one sits on a front that has a bench below its window. `wide` and `tall` stretch the piece, `turn` is its rotation about the upright axis. */
export const sills = (p: { x: number; y: number; z: number; turn: number }, wide: number, tall: number): Seat[] => {
  const c = Math.cos(p.turn),
    s = Math.sin(p.turn);
  return PLACES.map((at) => ({
    x: p.x + c * at * wide + s * OUT,
    y: p.y + s * at * wide - c * OUT,
    z: p.z + TOP * tall,
    face: Math.atan2(-c, s),
  }));
};
