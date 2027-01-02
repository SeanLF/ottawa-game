import { input } from "../../base/core/controls.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { hush, note } from "../../base/core/ui-store.ts";
import { busTake } from "../../life/public-transport/bus-takeover.ts";
import { boatRow } from "../../place/nature/water/boat-rules.ts";
import { costs } from "../../place/nature/water/dock.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { tiny } from "../character/current-character.ts";
import { purse } from "../money/index.ts";
import { money } from "../money/rules.ts";
import { oath } from "./officer-costume.ts";
import type { Turn } from "./police-frame.ts";
import { nothingStolen } from "./protected-places.ts";
import { empty, modelOf, thing } from "./stealable-things.ts";
import type { Sight } from "./take-targets.ts";
import type { takingVehicles } from "./taking-vehicles.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Left, Prize } from "./theft-types.ts";
import type { hoist } from "./tow-lift.ts";
import { rides } from "./vehicle-theft.ts";

interface Needs {
  strong: ReturnType<typeof hoist>;
  mighty: ReturnType<typeof takingVehicles>["mighty"];
  known: (o: object | undefined) => Left | undefined;
}

const REMINDS = 7,
  STANDS = 0.4,
  TELLS = 1.2;

const by = (state: TheftState): string =>
  input.device() === "pad" &&
  (state.gun?.state()?.up || !input.active.some((c) => c.action === "arms" && c.gamepad.length))
    ? "board"
    : "arms";
const hint = (p: Prize, swaps: boolean): string =>
  p.bus ? busTake.says : `${swaps ? "Swap for" : "Take"} the ${rides.takes[modelOf(p)].says}`;
const robs = ({ known }: Needs, p: Prize): boolean =>
  me.dream <= 0 && !empty(p) && !p.loose && known(thing(p)) === undefined && (nothingStolen(me) || oath());

const getsOff = (state: TheftState, { pose }: Turn): void => {
  if ((uni.uT.value - state.began < REMINDS || Math.abs(pose.ahead) < STANDS) && uni.uT.value - state.said > TELLS) {
    state.said = uni.uT.value;
    note({ symbol: "", says: "Get off", action: by(state) }, SHOW);
  }
};
const boards = (state: TheftState, { plane, other }: Sight & { plane: string }): void => {
  if (other || uni.uT.value - state.said > TELLS) {
    state.said = uni.uT.value;
    note({ symbol: "", says: plane, action: by(state) }, SHOW);
  }
};
const aboard = (sight: Sight): sight is Sight & { plane: string } => Boolean(sight.plane);

const liftSays = ({ strong, mighty }: Needs, { pose }: Turn): string | null => {
  const lifts = mighty(pose) ? (strong.holds() ? "Put it down" : strong.near(me)) : null;
  return typeof lifts === "string" ? lifts : lifts ? `Lift the ${rides.takes[lifts.says].says}` : null;
};
const lifting = (state: TheftState, needs: Needs) => {
  let lifted: string | null = null;
  return (turn: Turn): boolean => {
    const says = liftSays(needs, turn);
    if (says) {
      if (uni.uT.value - state.said > TELLS || says !== lifted) {
        state.said = uni.uT.value;
        note({ symbol: "", says, action: by(state) }, SHOW);
      }
      lifted = says;
      return true;
    }
    if (lifted) {
      lifted = null;
      hush();
    }
    return false;
  };
};
const boatSays = (boat: NonNullable<TheftState["nearBoat"]>): string => {
  if (boat.model === "police-boat") return "Steal the police boat";
  const pays = costs({ rent: boat.rent ?? null }, purse.get().money);
  return pays ? `Rent the ${boatRow[boat.model].says}, ${money(pays, past())}` : `Take the ${boatRow[boat.model].says}`;
};
const offersBoat = (state: TheftState, boat: NonNullable<TheftState["nearBoat"]>, { wasBoat }: Sight): void => {
  if (boat.key !== wasBoat?.key || uni.uT.value - state.said > TELLS) {
    state.said = uni.uT.value;
    note({ symbol: "", says: boatSays(boat), action: by(state) }, SHOW);
  }
};

const offersRide = (state: TheftState, needs: Needs) => {
  let added: string | null = null;
  return ({ pose }: Turn, { was, wasBoat }: Sight): void => {
    if (!state.near || robs(needs, state.near)) {
      if (was || wasBoat) hush();
      state.said = 0;
      return;
    }
    const more = offered.second ?? (offered.fare ? "Ride along" : null);
    if (state.near !== was || more !== added || uni.uT.value - state.said > TELLS) {
      added = more;
      state.said = uni.uT.value;
      note(
        {
          symbol: "",
          says: hint(state.near, pose.ride !== null),
          action: by(state),
          ...(more && { other: { says: more, action: "board" } }),
        },
        SHOW,
      );
    }
  };
};

export const takeHints = (state: TheftState, needs: Needs) => {
  const lifts = lifting(state, needs),
    rideHint = offersRide(state, needs);
  return (turn: Turn, sight: Sight): void => {
    if (offered.ride) {
      state.said = 0;
      return;
    }
    if (state.wagon && turn.ready) {
      getsOff(state, turn);
      return;
    }
    if (aboard(sight)) {
      boards(state, sight);
      return;
    }
    if (tiny() && lifts(turn)) return;
    if (state.nearBoat) {
      offersBoat(state, state.nearBoat, sight);
      return;
    }
    rideHint(turn, sight);
  };
};
