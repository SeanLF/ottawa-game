import { KINDS } from "../aircraft/helicopter-kinds.ts";
import type { Lamped } from "./headlights.ts";

export interface FlightPose {
  x: number;
  y: number;
  z: number;
  face: number;
  fly: string | null;
  under: (x: number, y: number) => number;
}
export const flightLamp = (p: FlightPose, kindIndex: number | null, heat: number): Lamped | null => {
  if (p.fly === "balloon") {
    return {
      x: p.x,
      y: p.y,
      z: p.z,
      dx: Math.cos(p.face),
      dy: Math.sin(p.face),
      front: 0,
      lamp: "balloon",
      shine: heat,
      above: Math.max(0, p.z - p.under(p.x, p.y)),
    };
  }
  const kind = kindIndex !== null ? KINDS[kindIndex] : p.fly === "plane" ? KINDS[2] : null;
  if (!kind) return null;
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    dx: Math.cos(p.face),
    dy: Math.sin(p.face),
    front: kind.long,
    lamp: kind.craft === "rotor" ? "helicopters" : "planes",
    above: Math.max(0, p.z - p.under(p.x, p.y)),
  };
};
