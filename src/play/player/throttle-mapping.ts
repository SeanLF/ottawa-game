export type Steers = "ride" | "plane" | "rotor" | "air" | "feet";
export interface Gear {
  ahead: number;
  up: number;
  hurry: boolean;
}
const FULL = 0.85,
  HALF = 0.5,
  FORWARD = 0.3,
  CLEAR = 12;
export const geared = (seat: Steers, ahead: number, up: number, lift: number): Gear => {
  if (seat === "ride") return { ahead, up, hurry: up > FULL };
  if (seat === "plane") return { ahead: Math.max(-1, Math.min(1, ahead + up)), up: 0, hurry: up > FULL };
  if (seat === "rotor") return { ahead, up, hurry: false };
  const fast = seat === "air" && ahead > FORWARD && up > HALF;
  return { ahead, up: fast && lift > CLEAR ? 0 : up, hurry: fast };
};
