import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { lots, me, uni } from "../../base/core/runtime-globals.ts";
import { layers, world as town } from "../../base/core/world-settings.ts";
import { drives, roadway, walks } from "../../place/ground/roads/road-network.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { aside as dodge } from "../../play/rides/dodge-rules.ts";
import type { Lent } from "../physics/fallen-bodies.ts";
import type { Sort as Skeleton } from "../physics/ragdoll-pieces.ts";
import { carriedGoodsAndDogs } from "./carried-goods-and-dogs.ts";
import { chillOf, rowOf } from "./clothes.ts";
import { crowdFilling } from "./crowd-filling.ts";
import { crowdFrame } from "./crowd-frame.ts";
import { startState } from "./crowd-state.ts";
import { crowdTimes } from "./crowd-times.ts";
import { dogs } from "./dogs.ts";
import { type Air, QUIET } from "./habits.ts";
import { company } from "./instanced-people.ts";
import { keepingDistance } from "./keeping-distance.ts";
import { pushed as pushedAt } from "./obstacles.ts";
import { ordersToPeople } from "./orders-to-people.ts";
import { peopleArriving } from "./people-arriving.ts";
import type { Dog, Order, Part, Person, Rule, World } from "./person.ts";
import { personAnimating } from "./person-animating.ts";
import { personDrawing } from "./person-drawing.ts";
import { personFollowing } from "./person-following.ts";
import { personHeading } from "./person-heading.ts";
import { personMounted } from "./person-mounted.ts";
import { personOrders } from "./person-orders.ts";
import { personPace } from "./person-pace.ts";
import { personReactions } from "./person-reactions.ts";
import { blankTurn } from "./person-turn.ts";
import { personWaking } from "./person-waking.ts";
import { props } from "./props.ts";
import type { Loose } from "./runaway-horses.ts";
import { grades } from "./walkability.ts";
import { walkingAnimations } from "./walking-animations.ts";
import { footfall } from "./walking-ground.ts";
import { GRID, makeWays, spot } from "./ways.ts";

const outside = (): Air => {
    const { hour, month } = town.get(),
      { snow, rain } = skies();
    return { hour, chill: chillOf(month, snow), rain, past: past() };
  },
  inside = (): Air => ({ hour: town.get().hour, chill: 0, rain: 0, inside: true, past: past() });
export const folk = async (
  scene: THREE.Scene,
  world: World,
  own?: number[][],
  dense = 1,
  air: () => Air = own ? inside : outside,
) => {
  const roofed = air === inside,
    [draw, raw] = await Promise.all([company(scene, roofed), own ?? walks()]),
    road = own ? null : roadway((await drives()).ways);
  const ways = makeWays(raw, dense),
    meets = new Map<number, number[]>(),
    near = new Map<string, Set<number>>(),
    chance = lots(Math.floor(Math.random() * 1e9) + 7);
  for (let me2 = 0; me2 < ways.length; me2 += 1) {
    const w = ways[me2];
    for (const e of w.ends) meets.set(e, [...(meets.get(e) ?? []), me2]);
    for (let s = 0; s <= w.long + 12; s += 24) {
      const k = Math.min(
          w.far.length - 1,
          w.far.findIndex((f) => f >= s) < 0 ? w.far.length - 1 : w.far.findIndex((f) => f >= s),
        ),
        cell = `${Math.floor(w.at[k * 2] / GRID)},${Math.floor(w.at[k * 2 + 1] / GRID)}`;
      near.set(cell, (near.get(cell) ?? new Set()).add(me2));
    }
  }
  const high = grades(world, ways, meets, (k, s) => spot(ways[k], s));

  const { all } = draw;
  if (layers().people) await draw.first();

  const people: Person[] = [];
  const parts = new WeakMap<Person, Part>();

  const state = startState();
  const { act, shift, rides, legs, stroll } = walkingAnimations({ all, chance, parts });
  const { arrive, clear, count, enter, next, outworn, planted, wardrobe } = peopleArriving(state, {
    act,
    air,
    chance,
    draw,
    high,
    near,
    parts,
    people,
    road,
    roofed,
    ways,
    world,
  });
  const { alight, back, child, clasps, joins, leavesQueue, limps, loose, obey, putDown, scared } = ordersToPeople(
    state,
    {
      air,
      chance,
      clear,
      draw,
      enter,
      high,
      near,
      parts,
      people,
      walking: { act, shift, stroll },
      ways,
    },
  );
  if (!roofed)
    dogs(scene).then(
      (d) => {
        state.pack = d;
      },
      (e) => {
        console.warn("no dogs", String(e));
      },
    );
  const hands = props(scene).then(
    (g) => {
      state.goods = g;
    },
    (e) => {
      console.warn("empty hands", String(e));
    },
  );
  if (own) await hands;
  const settle = (p: { x: number; y: number; z: number; face: number }, dt: number) => {
    const z = footfall(world, p);
    if (z !== null) p.z += (z - p.z) * Math.min(1, dt * 10);
  };
  const { heel, carry, hangs, perches, hears, roam, rest } = carriedGoodsAndDogs(state, {
    all,
    chance,
    draw,
    world,
    settle,
  });

  const spare = new WeakSet<Person>();

  const spared = (p: Person): boolean =>
    spare.has(p) || parts.get(p)?.shown === "shoulders" || !!rowOf(all[p.kind].id).spared;

  const pets = (): Dog[] => [...people.flatMap((p) => parts.get(p)?.dog ?? []), ...state.strays];
  const { afresh, followTimes } = crowdTimes(state, { air, high, parts, people, ways });
  const { fillStreets } = crowdFilling(state, { air, arrive, outworn, parts, people, wardrobe, ways });

  const him = { x: me.x, y: me.y, vx: 0, vy: 0 };
  const { about, among, clearOf, follows, leads, moves, open, push, side } = keepingDistance(state, {
    him,
    parts,
    people,
    planted,
    settle,
    world,
  });
  const pushed = (p: Person): boolean => pushedAt(p, about(p));

  const herd: Loose[] = [];
  const { beginFrame } = crowdFrame(state, { chance, draw, herd, him, people, world });

  const { wakes, dozes, catchesUp, ridesShoulders, dropsCompanyPose } = personWaking(state, {
    carry,
    child,
    draw,
    hangs,
    leavesQueue,
    parts,
    perches,
    spared,
  });
  const { hearsOrders, goesHome, followsOrders } = personOrders(state, {
    orders: { child, clasps, obey },
    parts,
    spared,
    stroll,
  });
  const { getsOutOfTheWay, changesPose, takesStand } = personReactions(state, {
    chance,
    dodge,
    pushed,
    scared,
    stroll,
    world,
  });
  const { animates } = personAnimating({ legs, rides });
  const { keepsCompany } = personFollowing({ follows, planted, settle, world });
  const heading = personHeading(state, { back, distance: { about, open, push }, next, parts, people, ways });
  const mounted = personMounted(state, { distance: { among, clearOf, open }, settle });
  const { goesOwnWay } = personPace(state, {
    back,
    distance: { among, leads, moves, side },
    heading,
    mounted,
    settle,
    world,
  });
  const { carries, draws } = personDrawing(state, {
    draw,
    goods: { carry, hangs, hears, heel },
    loose,
  });
  const turn = blankTurn();

  const step = (dt: number) => {
    count();
    followTimes();
    const rain = fillStreets();
    const rush = beginFrame(dt);
    turn.whole = dt;
    turn.rain = rain;
    turn.rush = rush;
    for (const p of people) {
      turn.p = p;
      wakes(turn);
      if (dozes(turn)) continue;
      catchesUp(turn);
      if (ridesShoulders(turn)) continue;
      dropsCompanyPose(turn);
      hearsOrders(turn);
      goesHome(turn);
      followsOrders(turn);
      getsOutOfTheWay(turn);
      changesPose(turn);
      takesStand(turn);
      if (!keepsCompany(turn) && p.pace && !turn.holds) goesOwnWay(turn);
      animates(turn);
      carries(turn);
      draws(turn);
    }
    for (const d of state.strays) roam(d, dt);
    state.rule?.placed?.();
    state.street?.placed?.();
  };
  return {
    step,
    rest,
    people,
    parts,
    joins,
    limps,
    dogs: pets,
    child,
    spared,
    spare,
    herd,
    nameOf: (p: Person): string => all[p.kind].id,
    quiet: (p: Person): boolean => QUIET.has(parts.get(p)?.habit ?? ""),
    alight,
    learn: draw.learn,
    lend: async (count: number): Promise<Lent<Person>> => {
      const l = await draw.lend(count);
      return {
        sort: (p) => l.sort(p.kind) as Skeleton | null,
        take: (p) => l.take(p.kind),
        give: (p, row) => {
          l.give(p.kind, row);
        },
        now: (p) => l.now(p.kind, p.act, uni.uT.value),
        write: (p, row, cells) => {
          l.write(p.kind, row, cells);
        },
      };
    },
    lays: (to: (p: Person, order: Order | null) => Order | null): void => {
      state.lays = to;
    },
    hire: draw.hire,
    beast: draw.beast,
    rule: (to: Rule | null): void => {
      state.rule = to;
      if (to) putDown();
      afresh();
    },
    minds: (to: Rule): void => {
      state.street = to;
    },
  };
};
