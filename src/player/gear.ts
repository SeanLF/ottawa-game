/** What he steers: a ride on the ground, a plane with its wheels and wings, a helicopter, something else that hovers, or his own feet. */
export type Steers = "ride" | "plane" | "rotor" | "air" | "feet";
export interface Gear {
  ahead: number;
  up: number;
  hurry: boolean;
}
/** From here on a trigger is pressed all the way. */
const FULL = 0.85,
  HALF = 0.5,
  FORWARD = 0.3,
  /** So high he comes before the trigger is only speed, in metres. */ CLEAR = 12;
/** What the triggers of a controller do. The right one is faster in everything: on a ride and in a plane it is the throttle and the left one brakes. In a helicopter they are only up and down, and the stick is the way. Whatever else hovers goes straight up with it while the stick rests, and faster along his look once the stick is forward. */
export const geared = (seat: Steers, ahead: number, up: number, lift: number): Gear => {
  if (seat === "ride") return { ahead, up, hurry: up > FULL };
  if (seat === "plane") return { ahead: Math.max(-1, Math.min(1, ahead + up)), up: 0, hurry: up > FULL };
  if (seat === "rotor") return { ahead, up, hurry: false };
  const fast = seat === "air" && ahead > FORWARD && up > HALF;
  return { ahead, up: fast && lift > CLEAR ? 0 : up, hurry: fast };
};
