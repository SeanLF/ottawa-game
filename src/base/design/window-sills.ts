import type { Seat } from "../../place/street/sitting/seat-registry.ts";

const PLACES = [-1.02, -0.23, 0.56],
  TOP = 0.52,
  OUT = 0.35;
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
