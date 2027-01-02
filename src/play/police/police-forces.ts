import { heard } from "../../base/core/hearing.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import type { Person } from "../../life/people/person.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import type { waterside } from "../../place/nature/water/boaters.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { escorting } from "../air-combat/escort-mission.ts";
import { hunting } from "../air-combat/helicopter-chase.ts";
import { glass } from "../drinking/drink-state.ts";
import { taken } from "../player/current-vehicle.ts";
import { fires } from "./burning-vehicles.ts";
import { damage } from "./damage.ts";
import { drones } from "./drones.ts";
import { guards } from "./guards.ts";
import { wanted } from "./law-enforcement.ts";
import { medics } from "./medics.ts";
import { oath } from "./officer-costume.ts";
import { launches } from "./police-boat.ts";
import { policeDeeds } from "./police-deeds.ts";
import { minded } from "./stealable-things.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import { rides } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  boats: { canal: () => Awaited<ReturnType<typeof waterside>> | null } | undefined;
  lesson: { readonly on: boolean };
  leave: () => void;
  motorOf: (model: string) => NonNullable<ReturnType<Traffic["make"]>> | null;
}

const surrenders = (state: TheftState, { site, boats, leave }: Needs): string => {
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
};

const damages = (
  state: TheftState,
  { site, lesson }: Needs,
  law: ReturnType<typeof wanted>,
  broken: ReturnType<typeof policeDeeds>["broken"],
): ReturnType<typeof damage> =>
  damage(site, {
    robbed: state.robbed,
    bills: (car, cost, meant) => {
      if (
        minded() &&
        !oath() &&
        (meant || !lesson.on) &&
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

export const policeForces = (state: TheftState, needs: Needs) => {
  const { site, boats, lesson, motorOf } = needs;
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
    () => surrenders(state, needs),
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

  const { did, broken } = policeDeeds({ law, lesson });
  const dented = damages(state, needs, law, broken);
  return { posts, air, chopper, force, river, law, help, did, broken, dented };
};
