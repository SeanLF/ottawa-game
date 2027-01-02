import { input } from "../../base/core/controls.ts";
import { onHappen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { lights } from "../../interface/hud/beacon-state.ts";
import { learning } from "../../interface/hud/tutorial-state.ts";
import type { BusOffer } from "../../life/public-transport/bus-takeover.ts";
import { alarm } from "../../life/traffic/alarm.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import type { Seat } from "../../place/street/sitting/seat-registry.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { hum } from "../rides/engine-sound.ts";
import { armedCrowd } from "./armed-crowd.ts";
import { blastVictims } from "./blast-victims.ts";
import { burningVehicles } from "./burning-vehicles.ts";
import { bystanderHits } from "./bystander-hits.ts";
import { cruiserHooks } from "./cruiser-hooks.ts";
import { cruisers } from "./cruisers.ts";
import { fireRound } from "./fire-round.ts";
import { shelf } from "./garage-storage.ts";
import { horseFreeing } from "./horse-freeing.ts";
import { leavingVehicles } from "./leaving-vehicles.ts";
import { nearestTo } from "./nearest.ts";
import { parkedStock } from "./parked-stock.ts";
import { policeBoard } from "./police-board.ts";
import { policeForces } from "./police-forces.ts";
import { beginTurn, startTurn } from "./police-frame.ts";
import { policeRequests } from "./police-requests.ts";
import { pursuitRound } from "./pursuit-round.ts";
import { rideSounds } from "./ride-sounds.ts";
import { rideUpkeep } from "./ride-upkeep.ts";
import { roadConduct } from "./road-conduct.ts";
import { stealableOffers } from "./stealable-offers.ts";
import { streetRound } from "./street-round.ts";
import { takeHints } from "./take-hints.ts";
import { takeTargets } from "./take-targets.ts";
import { takingVehicles } from "./taking-vehicles.ts";
import { theftEvents } from "./theft-events.ts";
import { startState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { hoist } from "./tow-lift.ts";
import { trafficOffences } from "./traffic-offences.ts";
import { vehicleImpacts } from "./vehicle-impacts.ts";
import { rides } from "./vehicle-theft.ts";

export const taking = (
  site: Site,
  buses: (x: number, y: number) => Iterable<BusOffer> = () => [],
  boats?: { canal: () => Awaited<ReturnType<typeof waterside>> | null; board: (seat: Seat) => boolean },
) => {
  const state = startState(site);

  const engine = hum();
  const motorOf = (model: string) =>
    rows[rides.takes[model]?.ride as Vehicle]?.found ? (site.street()?.make(model) ?? null) : null;
  const { posts, air, chopper, force, river, law, help, did, broken, dented } = policeForces(state, {
    site,
    boats,
    lesson: learning,
    leave: () => leave(),
    motorOf,
  });

  const offers = stealableOffers(state, { site, buses, motorOf });
  const { stay, parks, clears, known, parkedOwn, leave, rollEmpty } = leavingVehicles(state, {
    site,
    law,
    motorOf,
  });

  const stock = parkedStock(state, { site, clears });

  const frees = horseFreeing(state, { site });

  const strong = hoist({
    street: () => site.street() ?? null,
    yard: (x, y, d) => site.yard?.(x, y, d) ?? null,
    free: (x, y) => site.free(x, y),
    ground: (x, y) => site.ground(x, y),
    people: () => site.crowd()?.people ?? [],
    may: (model) => rides.takes[model]?.ride === "car",
    stays: (one) => {
      stay(
        one,
        rides.takes[one.model].says,
        () => site.street()?.parked.includes(one) ?? false,
        () => {
          site.street()?.unpark(one);
        },
        "took",
      );
    },
  });
  const { suffers, smokes } = burningVehicles(state, { site, leave, motorOf, help, parks, frees });
  const { mighty, take, brings } = takingVehicles(state, {
    site,
    law,
    boats,
    leave,
    motorOf,
    did,
    force,
    strong,
    help,
    dented,
  });

  input.on("take", take);
  shelf.sees = (models) => {
    const street = site.street();
    return nearestTo(models, me, [
      ...(street?.rides ?? []),
      ...(street?.parked ?? []),
      ...site.machines().map(({ fleet, x, y }) => ({ model: fleet, x, y })),
    ]);
  };

  const { bodyOf, unhorsed, falls, rams, runsOver } = vehicleImpacts(state, {
    site,
    law,
    leave,
    motorOf,
    parks,
    did,
    suffers,
  });
  const events = theftEvents(state, { site, law, lesson: learning, did, broken, suffers, bodyOf });
  onHappen(events);
  const cops = cruisers(site, cruiserHooks(state, { suffers }));

  alarm.on(blastVictims(state, { site, law }));

  const { minds, tested } = trafficOffences(state, { site, law, leave, posts, did });

  const arm = armedCrowd(state, { site, law, posts, help, dented, did, air, chopper, river, frees, stay });
  const upkeep = rideUpkeep(state, { site, leave, did, strong, take, brings, bodyOf, rams }),
    burns = fireRound(state, { site, lesson: learning, help, dented, smokes }),
    conducts = roadConduct(state, { site, lesson: learning, posts, did, runsOver, minds, tested }),
    sounds = rideSounds({ site, engine, bodyOf }),
    street = streetRound(state, { site, stock, posts, did }),
    pursues = pursuitRound(state, { site, law, air, chopper, force, river, cops, bodyOf, beacons: lights }),
    boards = policeBoard(state, { site, law, force }),
    finds = takeTargets(state, { site, law, boats, offers }),
    hints = takeHints(state, { strong, mighty, known }),
    turn = startTurn(state);

  return {
    ...bystanderHits(state, { site, falls, unhorsed }),
    law,
    hunt: chopper.now,
    force: force.now,
    duel: force.duel,
    river: river.now,
    ...policeRequests(state, { site, leave, parks, clears, parkedOwn, bodyOf }),
    help,
    cars: cops.cars,
    step: (dt: number, out: boolean): void => {
      upkeep.remembers();
      beginTurn(turn, site, dt, out);
      rollEmpty(dt);
      upkeep.stopsToLeave(turn);
      upkeep.hoists(turn);
      if (turn.crowd) arm(turn.crowd);
      upkeep.fitsRide(turn);
      upkeep.answersCalls(turn);
      upkeep.pullsOut(turn);
      upkeep.rams(turn);
      burns(turn);
      conducts(turn);
      sounds(turn);
      street.tends(turn);
      street.drivesWagon(turn);
      pursues(turn);
      boards(turn);
      hints(turn, finds(turn));
    },
  };
};
