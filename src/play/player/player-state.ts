import { me } from "../../base/core/runtime-globals.ts";
import type { Stage } from "../flying/landing-stages.ts";
import type { Drop } from "../flying/parachute-rules.ts";
import type { Lost } from "../tricks/bail-slide.ts";
import { type Hands, NONE as RESTS } from "./aerobatics.ts";
import type { Contact } from "./contact.ts";
import { type Crouch, UPRIGHT } from "./crouch.ts";
import type { fell as fallFrom } from "./fall-detection.ts";
import { rows } from "./move.ts";
import { NEAR } from "./treads.ts";
import type { Trip } from "./trip.ts";
import type { Tumble } from "./tumble.ts";

export interface PlayerState {
  drop: Drop | null;
  told: number;
  trip: Trip | null;
  eye: number | null;
  vx: number;
  vy: number;
  hop: number;
  leap: number;
  fall: number;
  wrote: number;
  planted: [number, number] | null;
  touches: Contact[];
  aloft: boolean;
  descent: ReturnType<typeof fallFrom>["from"];
  flying: boolean;
  rises: number | null;
  heat: number;
  fling: Tumble | null;
  spilt: Lost | null;
  taps: number | null;
  blown: number | null;
  stage: Stage | null;
  shoots: number;
  soars: boolean;
  jumped: boolean;
  flew: boolean;
  skated: number | null;
  ace: Hands;
  squat: Crouch;
  rise: number;
  quiet: number;
  boost: number;
  roofed: boolean;
  takes: number;
  strolled: boolean;
  sank: number;
  pace: number;
}

export const startState = (): PlayerState => ({
  drop: null,
  told: -Infinity,
  trip: null,
  eye: null,
  vx: 0,
  vy: 0,
  hop: 0,
  leap: 0,
  fall: 0,
  wrote: me.look,
  planted: [me.x, me.y],
  touches: [],
  aloft: me.lift > 0,
  descent: null,
  flying: false,
  rises: null,
  heat: 0,
  fling: null,
  spilt: null,
  taps: null,
  blown: null,
  stage: null,
  shoots: 0,
  soars: false,
  jumped: false,
  flew: false,
  skated: null,
  ace: RESTS,
  squat: UPRIGHT,
  rise: 0,
  quiet: 0,
  boost: 0,
  roofed: false,
  takes: NEAR,
  strolled: false,
  sank: 0,
  pace: rows.walk.cruise,
});
