/** What the wheel asks of him, until the next step, whether he is up there now, whether the fire of the balloon burns, and whether he falls, hangs under a parachute or sits in a plane, where the keys for up and down do something else. */
export const sky: { asks: "up" | "down" | null; up: boolean; burns: boolean; other: boolean } = {
  asks: null,
  up: false,
  burns: false,
  other: false,
};
