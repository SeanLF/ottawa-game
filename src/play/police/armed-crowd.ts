import { uni } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { rowOf } from "../../life/people/clothes.ts";
import type { Folk, Order, Person } from "../../life/people/person.ts";
import { mayFall, unseat } from "../../place/street/street-life/unseated.ts";
import type { hunting } from "../air-combat/helicopter-chase.ts";
import type { damage } from "./damage.ts";
import type { drones } from "./drones.ts";
import type { guards } from "./guards.ts";
import { keeps } from "./jail-timer.ts";
import { rules } from "./law.ts";
import type { wanted } from "./law-enforcement.ts";
import type { medics } from "./medics.ts";
import type { launches } from "./police-boat.ts";
import { minded } from "./stealable-things.ts";
import { SHOW } from "./theft-limits.ts";
import type { TheftState } from "./theft-state.ts";
import type { Loose, Site } from "./theft-types.ts";
import type { Spot } from "./vehicle-theft.ts";
import { armed } from "./weapon-reactions.ts";

interface Needs {
  site: Site;
  law: ReturnType<typeof wanted>;
  posts: ReturnType<typeof guards>;
  help: ReturnType<typeof medics>;
  dented: ReturnType<typeof damage>;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
  air: ReturnType<typeof drones>;
  chopper: ReturnType<typeof hunting>;
  river: ReturnType<typeof launches>;
  frees: (horse: object, way: number) => boolean;
  stay: (thing: Spot, says: string, there: () => boolean, clear: () => void, as: "lies") => void;
}

type Reactions = Parameters<typeof armed>[2];

const ordering =
  (state: TheftState, { law, posts, help, dented }: Needs) =>
  (p: Person): Order | null => {
    const helps = help.order(p);
    if (helps) return helps;
    const beat =
      (state.gun?.fallen(p) ? null : ((posts.sentry(p) ? null : law.order(p)) ?? posts.order(p))) ??
      state.gun?.order(p) ??
      null;
    return beat ?? state.robbed.order(p) ?? dented.order(p);
  };

const grounding =
  ({ law, did, air, chopper, river }: Needs): Reactions["grounds"] =>
  (id, way, push) => {
    if (id === river.id) {
      if (river.down()) did("shotboat", true);
      return;
    }
    if (id === chopper.id) {
      if (chopper.down()) did("shotheli", true);
      return;
    }
    air.down(id, way, push);
    if (minded()) law.notes("drone");
  };

const unseating =
  ({ site, stay }: Needs, crowd: Folk): Reactions["unseats"] =>
  (r, way) => {
    const street = site.street(),
      off = street && unseat(street, crowd, r, way);
    if (street && off?.bike) {
      const one = off.bike;
      stay(
        one,
        "",
        () => street.parked.includes(one),
        () => {
          street.unpark(one);
        },
        "lies",
      );
    }
    return off?.who ?? null;
  };

const hearing =
  (state: TheftState, { law, did }: Needs) =>
  (what: Parameters<Parameters<typeof armed>[3]>[0]): void => {
    if (what === "bang" && law.leaves()) law.notes(what);
    else did(what, true);
    if (what !== "memorial" || !minded()) return;
    state.gun?.calm();
    keeps(rules.most, uni.uT.value);
    note({ symbol: "", says: "Not here. A soldier is buried here." }, SHOW * 4);
  };

const arms = (state: TheftState, needs: Needs, crowd: Folk): ReturnType<typeof armed> => {
  const { site, law, air, chopper, river, frees } = needs;
  const pulled = (): Loose[] => (site.street()?.rides ?? []).flatMap(({ team }) => (team && !team.gone ? [team] : []));
  return armed(
    crowd,
    site.view,
    {
      ...law,
      flyers: () => [...air.bodies(), ...chopper.bodies(), ...river.bodies()],
      grounds: grounding(needs),
      drawn: pulled,
      frees,
      cyclists: () =>
        (site.street()?.rides ?? []).filter(
          (r) => r.fleet === "bikes" && mayFall(r, r.rider !== null && !!rowOf(site.street()?.who(r) ?? "").spared),
        ),
      unseats: unseating(needs, crowd),
    },
    hearing(state, needs),
    site.free,
    { ground: site.ground, street: site.street, buses: site.above?.buses, vehicles: site.vehicles },
  );
};

export const armedCrowd = (state: TheftState, needs: Needs) => {
  const of = ordering(state, needs);
  let ruled: Folk | null = null;
  return (crowd: Folk): void => {
    if (ruled === crowd) return;
    ruled = crowd;
    crowd.minds({ least: 0, begin: () => {}, of, placed: () => needs.law.placed() });
    state.gun = arms(state, needs, crowd);
  };
};
