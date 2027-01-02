import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { lots, me, uni } from "../../base/core/runtime-globals.ts";
import { layers, world as town } from "../../base/core/world-settings.ts";
import { drives, roadway, walks } from "../../place/ground/roads/road-network.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import type { Lent } from "../physics/fallen-bodies.ts";
import type { Sort as Skeleton } from "../physics/ragdoll-pieces.ts";
import { carriedGoodsAndDogs } from "./carried-goods-and-dogs.ts";
import { chillOf, rowOf } from "./clothes.ts";
import { crowdFilling } from "./crowd-filling.ts";
import { crowdFrame } from "./crowd-frame.ts";
import { ALONG } from "./crowd-limits.ts";
import { startState } from "./crowd-state.ts";
import { crowdTimes } from "./crowd-times.ts";
import { dogs } from "./dogs.ts";
import { halts } from "./gait.ts";
import { gaze, sight } from "./gaze.ts";
import { type Air, QUIET, SLOWED } from "./habits.ts";
import { company } from "./instanced-people.ts";
import { keepingDistance } from "./keeping-distance.ts";
import { pushed as pushedAt } from "./obstacles.ts";
import { ordersToPeople } from "./orders-to-people.ts";
import { peopleArriving } from "./people-arriving.ts";
import type { Dog, Order, Part, Person, Rule, World } from "./person.ts";
import { personFollowing } from "./person-following.ts";
import { personHeading } from "./person-heading.ts";
import { personMounted } from "./person-mounted.ts";
import { personOrders } from "./person-orders.ts";
import { personPace } from "./person-pace.ts";
import { blankTurn } from "./person-turn.ts";
import { personWaking } from "./person-waking.ts";
import { props } from "./props.ts";
import type { Loose } from "./runaway-horses.ts";
import { isLow } from "./unhoused.ts";
import { grades } from "./walkability.ts";
import { walkingAnimations } from "./walking-animations.ts";
import { footfall } from "./walking-ground.ts";
import { GRID, makeWays, spot } from "./ways.ts";

const SHARED = [1, 2, 3, 5, 6, 7] as const;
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
  const { hearsOrders, goesHome, followsOrders, getsOutOfTheWay, changesPose, takesStand } = personOrders(state, {
    chance,
    orders: { child, clasps, obey, scared },
    parts,
    pushed,
    spared,
    stroll,
    world,
  });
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
      const { part, dt, wasX, wasY } = turn;
      hearsOrders(turn);
      goesHome(turn);
      followsOrders(turn);
      getsOutOfTheWay(turn);
      changesPose(turn);
      takesStand(turn);
      const { order, tied, lead, holds } = turn;
      if (!keepsCompany(turn) && p.pace && !holds) goesOwnWay(turn);
      if (part) {
        const g = part.gait,
          far = dt > 0 ? Math.hypot(p.x - wasX, p.y - wasY) / dt : 0;
        if (!lead && (holds || (!order && !p.pace))) halts(g);
        g.vx = dt > 0 ? (p.x - wasX) / dt : 0;
        g.vy = dt > 0 ? (p.y - wasY) / dt : 0;
        if (order?.ill !== undefined || order?.backs || tied) g.v += (far - g.v) * Math.min(1, dt * 9);
        if (order?.mount) rides(p, part, far < g.v ? far : g.v);
        else if (order?.since === undefined) legs(p, part, g.v);
      }
      if (part) {
        part.rolled += Math.hypot(p.x - wasX, p.y - wasY);
        part.look +=
          ((part.shown === "phone" || part.shown === "sleeps"
            ? 0
            : gaze(
                uni.uT.value,
                p.own,
                me.lift < 3 ? sight(p, me) : null,
                part.mate ? sight(p, part.mate) : null,
                part.seen ? sight(p, part.seen) : p.shy ? sight(p, p.shy) : null,
              )) -
            part.look) *
          Math.min(1, dt * 5);
        if (part.stood) carry(part.stood.at, { ...part, shown: part.stood.what });
        if (!order || part.shown === "pram" || isLow(part.shown) || SLOWED[part.shown] || order.act === "films")
          carry(p, part);
        if ((order && (order.ill !== undefined || !order.pace)) || (part.dog && state.rule?.pet?.(part.dog)))
          loose(part, p);
        else heel(p, part, dt);
      }
      const face = order?.mount ? p.face - ALONG : p.face;
      p.drawn = draw.put(
        p.kind,
        p.x,
        p.y,
        p.z + (order?.high ?? 0),
        face,
        p.size,
        p.act,
        p.own,
        order && !order.from ? 0 : part?.look,
        order?.ill,
        part?.does.as === "old",
      );
      if (part?.does.pack) hangs(p, order?.high ?? 0, face);
      if (part?.does.ears && !order?.ill) hears(p, order?.high ?? 0, face, order && !order.from ? 0 : part.look);
      if (order?.mount && part?.hoofs) {
        const { acts } = all[order.mount.kind],
          { now, was } = part.hoofs;
        trod[0] = acts[now][0];
        trod[4] = acts[was][0];
        for (const k of SHARED) trod[k] = p.act[k] ?? (k === 5 ? 1 : 0);
        draw.put(order.mount.kind, p.x, p.y, p.z, face, p.size, trod);
      }
    }
    for (const d of state.strays) roam(d, dt);
    state.rule?.placed?.();
    state.street?.placed?.();
  };
  const trod = [0, 1, 0, 0, 0, 1, 0, 0] as Person["act"];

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
