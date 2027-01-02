import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Trick } from "../tricks/rules.ts";
import type { Vehicle, Wish } from "./move.ts";
import type { pilot } from "./vehicle-input.ts";

export interface Stride {
  dt: number;
  room: Inside | null;
  ride: Vehicle | null;
  controls: ReturnType<ReturnType<typeof pilot>>;
  helpless: boolean;
  going: number;
  calm: number;
  x0: number;
  y0: number;
  z0: number;
  drags: number;
  bobs: number;
  deaf: boolean;
  wheel: Trick["holds"];
  wish: Wish;
  most: number;
  n: number;
}

export const startStride = (): Stride => ({
  dt: 0,
  room: null,
  ride: null,
  controls: {
    pad: false,
    side: 0,
    pushed: 0,
    lookX: 0,
    lookY: 0,
    heldTrigger: 0,
    ahead: 0,
    up: 0,
    hurry: false,
  },
  helpless: false,
  going: 0,
  calm: 1,
  x0: 0,
  y0: 0,
  z0: 0,
  drags: 0,
  bobs: 0,
  deaf: false,
  wheel: undefined,
  wish: { hand: false, ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  most: 0,
  n: 0,
});
