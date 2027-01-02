import { me } from "../../base/core/runtime-globals.ts";
import { KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Subject } from "./camera-subject.ts";
import { settles } from "./crouch.ts";
import { taken } from "./current-vehicle.ts";
import type { gaze } from "./gaze.ts";
import { eyes, knees } from "./head-bob.ts";
import type { Air } from "./leaps.ts";
import type { Vehicle, Wheels } from "./move.ts";
import type { photography } from "./photo.ts";
import { brow, steady } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { seating } from "./seating.ts";
import shots from "./shots.json" with { type: "json" };
import { flat } from "./tumble.ts";

const LEVEL = { up: 0, left: 0 },
  HEADS = {
    nods: 0.8,
    leans: 0.4,
    soon: 9,
  };

interface Needs {
  photo: ReturnType<typeof photography>;
  sitting: ReturnType<typeof seating>;
  sight: ReturnType<typeof gaze>;
  leaps: () => Air | null;
  own: (ride: Vehicle) => Wheels;
}

export const cameraEyes = (state: PlayerState, needs: Needs) => {
  const { photo, sitting, sight, leaps, own } = needs;
  const springs = knees();
  const heads = { nods: 0, leans: 0 };
  const eyed = { sat: 0, before: 0, beside: 0, bob: 0, aside: 0, lies: 0 };
  let cab: [number, number, number] | undefined,
    sees: ReturnType<ReturnType<typeof gaze>["step"]>,
    gives: ReturnType<ReturnType<typeof knees>>;
  const turnsHead = ({ dt, inside, home }: Subject): void => {
    const k = 1 - Math.exp(-HEADS.soon * dt),
      much = inside && !steady() ? 1 - home : 0;
    heads.nods += ((inside?.nod ?? 0) * HEADS.nods * much - heads.nods) * k;
    heads.leans += ((inside?.leans ?? 0) * HEADS.leans * much - heads.leans) * k;
  };
  const findsEyes = ({ dt, ride, shot }: Subject): void => {
    eyed.lies = flat(state.fling);
    cab =
      shot === "eyes" && ride && !jet.now
        ? (shots.cabs as unknown as Partial<Record<string, [number, number, number]>>)[
            (taken.now?.ride === ride ? taken.now.model : own(ride).model) ?? ""
          ]
        : undefined;
    const [fore, high] =
      jet.now && shot === "eyes"
        ? JETS[jet.now.kind].seat
        : cab
          ? [cab[0], cab[1] - own(ride as Vehicle).hover]
          : [0, brow()];
    sees = sight.step(dt, jet.now && shot !== "photo" ? jet.run : null, {
      tilt: me.tilt + heads.nods,
      fore,
      high,
      eyes: shot === "eyes",
      calm: steady(),
    });
    eyed.sat = jet.now ? sees.up - brow() : high - brow();
    eyed.before = jet.now ? sees.ahead : fore;
    eyed.beside = jet.now ? sees.right : 0;
  };
  const feelsLegs = ({ dt, ride, shot, rush }: Subject): void => {
    const { up: bob, left: aside } = shot === "eyes" && !ride && !rush && !sitting.now && !steady() ? eyes.sway : LEVEL;
    eyed.bob = bob;
    eyed.aside = aside;
    gives = springs(
      dt,
      leaps(),
      !photo.left &&
        !ride &&
        !state.trip &&
        !sitting.now &&
        !state.fling &&
        !state.flying &&
        !state.aloft &&
        !state.stage,
    );
    if (dt) settles(state.squat, photo.left ? 0 : Math.hypot(state.vx, state.vy), dt);
  };
  const looks = (subject: Subject): void => {
    findsEyes(subject);
    feelsLegs(subject);
  };
  return { turnsHead, looks, eyed, heads, cabin: () => cab, seen: () => sees, sprung: () => gives };
};
