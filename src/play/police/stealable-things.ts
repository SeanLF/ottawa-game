import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Mount } from "../player/current-vehicle.ts";
import type { Vehicle } from "../player/move.ts";
import { nothingStolen, refusal } from "./protected-places.ts";
import type { Prize } from "./theft-types.ts";
import { rides } from "./vehicle-theft.ts";

export const minded = (): boolean => {
  const { mounties, crime, game } = world.get();
  return mounties && crime && game === "none";
};

export const refuses = (): boolean => {
  note({ symbol: "", says: refusal(nothingStolen(me) ? "theft" : "outfit", world.get().who.costume) }, 3600);
  return true;
};

export const modelOf = ({ bus, ride, stands, small }: Prize): string =>
  bus ? bus.model : ((ride ?? stands)?.model ?? small?.fleet ?? "horse");

export const mountOf = (p: Prize): Mount => {
  const model = modelOf(p);
  return {
    ride: rides.takes[model].ride as Vehicle,
    model,
    joint: p.stands?.joint,
    paint: p.ride ? `#${p.ride.paint.getHexString()}` : (p.stands?.paint ?? (p.bus ? "#ededec" : "")),
    harm: p.ride?.harm ?? p.stands?.car?.harm,
    team: p.ride?.team,
    bare: p.stands?.bare,
  };
};

export const thing = ({ bus, ride, stands, rider, loose, small }: Prize): object | undefined =>
  bus?.key ?? ride ?? stands ?? small ?? rider ?? loose;

export const empty = ({ ride }: Prize): boolean => ride?.team !== undefined && !ride.team.sits.length;
