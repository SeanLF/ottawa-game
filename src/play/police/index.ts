import { input } from "../../base/core/controls.ts";
import { onHappen } from "../../base/core/game-events.ts";
import { heard } from "../../base/core/hearing.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { lights } from "../../interface/hud/beacon-state.ts";
import { learning } from "../../interface/hud/tutorial-state.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import type { Person } from "../../life/people/person.ts";
import type { BusOffer } from "../../life/public-transport/bus-takeover.ts";
import { alarm } from "../../life/traffic/alarm.ts";
import type { Parked, Ride } from "../../life/traffic/ride.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import type { Seat } from "../../place/street/sitting/seat-registry.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { escorting } from "../air-combat/escort-mission.ts";
import { hunting } from "../air-combat/helicopter-chase.ts";
import { young } from "../character/current-character.ts";
import { glass } from "../drinking/drink-state.ts";
import { taken } from "../player/current-vehicle.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { hum } from "../rides/engine-sound.ts";
import { armedCrowd } from "./armed-crowd.ts";
import { blastVictims } from "./blast-victims.ts";
import { burningVehicles, fires } from "./burning-vehicles.ts";
import { bystanderHits } from "./bystander-hits.ts";
import { cruiserHooks } from "./cruiser-hooks.ts";
import { cruisers } from "./cruisers.ts";
import { damage } from "./damage.ts";
import { drones } from "./drones.ts";
import { fireRound } from "./fire-round.ts";
import { shelf } from "./garage-storage.ts";
import { guards } from "./guards.ts";
import { horseFreeing } from "./horse-freeing.ts";
import { wanted } from "./law-enforcement.ts";
import { leavingVehicles } from "./leaving-vehicles.ts";
import { medics } from "./medics.ts";
import { nearestTo } from "./nearest.ts";
import { oath } from "./officer-costume.ts";
import { parkedStock } from "./parked-stock.ts";
import { policeBoard } from "./police-board.ts";
import { launches } from "./police-boat.ts";
import { policeDeeds } from "./police-deeds.ts";
import { beginTurn, startTurn } from "./police-frame.ts";
import { pursuitRound } from "./pursuit-round.ts";
import type { Body } from "./ram.ts";
import { rideSounds } from "./ride-sounds.ts";
import { rideUpkeep } from "./ride-upkeep.ts";
import { roadConduct } from "./road-conduct.ts";
import { stealableOffers } from "./stealable-offers.ts";
import { minded } from "./stealable-things.ts";
import { streetRound } from "./street-round.ts";
import { takeHints } from "./take-hints.ts";
import { takeTargets } from "./take-targets.ts";
import { takingVehicles } from "./taking-vehicles.ts";
import { theftEvents } from "./theft-events.ts";
import { SHOW } from "./theft-limits.ts";
import { startState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { hoist } from "./tow-lift.ts";
import { trafficOffences } from "./traffic-offences.ts";
import { vehicleImpacts } from "./vehicle-impacts.ts";
import { rides } from "./vehicle-theft.ts";

const NOSED = 0.5;

export const taking = (
  site: Site,
  buses: (x: number, y: number) => Iterable<BusOffer> = () => [],
  boats?: { canal: () => Awaited<ReturnType<typeof waterside>> | null; board: (seat: Seat) => boolean },
) => {
  const state = startState(site);

  const engine = hum();
  const posts = guards(site, (p) => state.gun?.fallen(p) ?? false);
  const air = drones(site.view, site.above?.top ?? (() => 0), state.sound),
    chopper = hunting(site),
    force = escorting(site, (leaves) => {
      law.eases(leaves);
    }),
    river = launches(site, () => boats?.canal() ?? null);
  const law = wanted(
    site,
    state.sound,
    () => {
      const own = taken.now;
      if (glass.drove()) glass.bars();
      state.gun?.calm();
      if (jet.now) {
        const thing = jets.says();
        jets.drops(site.free);
        return thing;
      }
      if (offered.carried) {
        offered.off = true;
        return boats?.canal()?.his() ? "boat" : "tram";
      }
      if (!own) return "";
      leave();
      world.set({ ride: "walk" });
      return rides.takes[own.model].says;
    },
    (p) => state.gun?.fallen(p) ?? false,
    {
      ...posts,
      serves: (p) => posts.serves(p) || state.robbed.police.get(p) === true,
      wears: (p) => state.robbed.police.has(p),
    },
  );

  const NOBODY: ReadonlyMap<Person, number> = new Map(),
    help = medics(site, {
      hurt: () => state.gun?.lying() ?? NOBODY,
      fires: () => fires(state, motorOf),
      heals: (p) => {
        state.gun?.rises(p);
      },
      called: posts.called,
      officer: (p) => law.is(p),
      crew: state.robbed.crew,
    });

  const { did, broken } = policeDeeds({ law, lesson: learning });
  const dented = damage(site, {
    robbed: state.robbed,
    bills: (car, cost, meant) => {
      if (
        minded() &&
        !oath() &&
        (meant || !learning.on) &&
        !state.left.some((s) => s.thing === car && s.sort === "own") &&
        law.harms(car, cost, meant)
      )
        broken("vehicle");
    },
    says: (p, line) => {
      state.sound.shout(heard(p, me), site.crowd()?.nameOf(p).startsWith("Female") ?? false);
      note({ symbol: "", says: line }, SHOW * 2);
    },
  });

  const motorOf = (model: string) =>
    rows[rides.takes[model]?.ride as Vehicle]?.found ? (site.street()?.make(model) ?? null) : null;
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
    spills: (vx: number, vy: number, up: number): boolean => {
      if (young()) return false;
      if (taken.now) leave();
      world.set({ ride: "walk" });
      return site.throws(vx, vy, up);
    },
    thrownOut: (vx: number, vy: number, speed: number): boolean => site.thrownOut?.(vx, vy, speed) ?? false,
    rises: (p: Person): void => {
      state.gun?.rises(p);
    },
    high: (p: Person): number => state.gun?.high(p) ?? 0,
    drives: (r: Ride): string | null => (r.rider || r.team ? null : state.robbed.driver(r.model, r.own)),
    enlist: state.robbed.enlist,
    help,
    cars: cops.cars,
    body: (ride: string | null): Body & { steel: boolean } => {
      const kind = (ride ?? "walk") as Vehicle,
        own = bodyOf(kind);
      return { ...own, front: Math.max(NOSED, own.front), steel: Boolean(rows[kind].engine) };
    },
    his: (w: Omit<Parked, "kind" | "draw" | "yard" | "z">): boolean => {
      const z = site.ground(w.x, w.y),
        was = parkedOwn(w);
      if (!site.street()?.ready(w.model) || z === null) return false;
      if (was) clears(was);
      return parks({ ...w, z }, "own") !== null;
    },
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
