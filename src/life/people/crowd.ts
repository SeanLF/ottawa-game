import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { lots, me, uni, wrap } from "../../base/core/runtime-globals.ts";
import { layers, world as town } from "../../base/core/world-settings.ts";
import { quality } from "../../base/quality/settings.ts";
import { drives, roadway, walks } from "../../place/ground/roads/road-network.ts";
import { skies } from "../../place/nature/sky/live-sky.ts";
import { runaway } from "../../place/street/street-life/runaway.ts";
import { witness } from "../../place/street/street-life/witness.ts";
import { aside as dodge } from "../../play/rides/dodge-rules.ts";
import type { Lent } from "../physics/fallen-bodies.ts";
import type { Sort as Skeleton } from "../physics/ragdoll-pieces.ts";
import { aftermath } from "./aftermath.ts";
import { carriedGoodsAndDogs, REACH } from "./carried-goods-and-dogs.ts";
import { chillOf, rowOf } from "./clothes.ts";
import { crowdUsual } from "./crowd-size.ts";
import { startState } from "./crowd-state.ts";
import { dogs } from "./dogs.ts";
import { canters, gives, halts, walks as paces, picks, skirts, slips } from "./gait.ts";
import { gaze, sight } from "./gaze.ts";
import { type Air, dated, doing, over, QUIET, SLOWED } from "./habits.ts";
import { company } from "./instanced-people.ts";
import { HEEDS, HIM, keepingDistance, NOWAY } from "./keeping-distance.ts";
import { pushed as pushedAt } from "./obstacles.ts";
import { ordersToPeople } from "./orders-to-people.ts";
import { peopleArriving } from "./people-arriving.ts";
import type { Dog, Order, Part, Person, Rule, World } from "./person.ts";
import { berth, WIDEST } from "./personal-space.ts";
import { props } from "./props.ts";
import { waiters } from "./queue-waiters.ts";
import { backwards, facesHim, retreats } from "./reporter-animations.ts";
import { AMBLES, bolt, grazes, type Loose } from "./runaway-horses.ts";
import { headingTo } from "./steer.ts";
import { timeJump } from "./time-jump.ts";
import { heeds, isHeld, isLow } from "./unhoused.ts";
import { thinks } from "./update-throttle.ts";
import { closed, passing, track, veer } from "./veer.ts";
import { unseen } from "./visibility.ts";
import { grades, may } from "./walkability.ts";
import { ENDS, walkingAnimations } from "./walking-animations.ts";
import { footfall } from "./walking-ground.ts";
import { beside, clears, keeps, keepUp, slides, tarries, tucks } from "./walking-together.ts";
import { GRID, makeWays, spot } from "./ways.ts";

const LONG = 0.65,
  FIRST = 8,
  HORSE = 2.1,
  FADES = 4,
  LEADS = 0.6,
  SHARED = [1, 2, 3, 5, 6, 7] as const;
const outside = (): Air => {
    const { hour, month } = town.get(),
      { snow, rain } = skies();
    return { hour, chill: chillOf(month, snow), rain, past: past() };
  },
  inside = (): Air => ({ hour: town.get().hour, chill: 0, rain: 0, inside: true, past: past() });
const ALONG = Math.PI / 2;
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
  let street: Rule | null = null,
    lays = (_: Person, order: Order | null): Order | null => order;

  const people: Person[] = [];
  const parts = new WeakMap<Person, Part>();

  const state = startState();
  const { act, shift, rides, legs, stroll } = walkingAnimations(state, { all, chance, parts });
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
  let dream = me.dream,
    era = past();
  const afresh = (): void => {
    state.filled = 0;
    state.since = uni.uT.value;
  };
  const jumped = (): boolean => {
    const { hour, month } = town.get(),
      change = timeJump(state.was, { x: me.x, y: me.y, hour, month });
    state.turned = change.turned;
    state.was = change.now;
    return change.jumped;
  };
  const goalAt: [number, number, number, number] = [0, 0, 0, 0];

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

  const reports = (p: Person, part: Part, lead: Person, dt: number): void => {
    const s = (part.asks ??= { ahead: true, goes: wrap(p.face + Math.PI) }),
      { face } = p;
    p.face = s.goes;
    follows(p, part, lead, dt);
    s.goes = p.face;
    const way = part.keeps?.course ?? lead.face;
    p.face = facesHim(
      s,
      face,
      (p.x - lead.x) * Math.cos(way) + (p.y - lead.y) * Math.sin(way),
      Math.atan2(lead.y - p.y, lead.x - p.x),
      dt,
    );
    const shown = retreats(s, p.face) ? part.does.act : "umbrella";
    if (shown !== part.shown) {
      part.shown = shown;
      part.plays = "";
    }
  };

  const step = (dt: number) => {
    count();
    if (dream !== me.dream) {
      dream = me.dream;
      afresh();
      state.looked = [1e9, 1e9];
    }
    if (era !== past()) {
      era = past();
      for (const w of ways) w.open = undefined;
      high.forget();
      afresh();
      if (era)
        for (let k = people.length - 1; k >= 0; k -= 1) {
          const part = parts.get(people[k]);
          if (part?.does.act === "jog") people.splice(k, 1);
          else if (part) {
            part.does = dated(part.does);
            part.shown = doing(part.does, part.does.carry, air().rain).act;
            part.plays = "";
          }
        }
    }
    state.turned = false;
    if (jumped()) afresh();
    const usual = crowdUsual(me.dream, state.share, state.total, quality().people),
      want = me.lift > 90 || !layers().people ? 0 : Math.max(usual, state.rule?.least ?? 0);
    const { rain, chill } = air();
    if (state.dressing && wardrobe().of(chill)) state.dressing = false;
    let left = people.length;
    const gone = new Set<Person>();
    for (let k = people.length - 1; k >= 0; k -= 1) {
      const p = people[k],
        far = Math.hypot(p.x - me.x, p.y - me.y),
        told = parts.get(p)?.told;
      if (told?.gone && (told.into || far > 6)) {
        gone.add(p);
        left -= 1;
        continue;
      }
      if (told?.keep && far < (typeof told.keep === "number" ? told.keep : REACH * 1.12)) continue;
      if (
        !parts.get(p)?.lead &&
        (outworn(p, chill) ||
          (state.turned && !told && !state.rule && (far > 60 || (far > 12 && unseen(p, far, me)))) ||
          far > REACH * 1.12 ||
          (far > 115 && state.guests.has(p) && !state.rule) ||
          (left > want * 1.15 && (!want || (far > 45 && unseen(p, far, me)))) ||
          (!me.dream && ways[p.way].kind === 3))
      ) {
        gone.add(p);
        left -= 1;
      }
    }
    if (gone.size)
      for (let k = people.length - 1; k >= 0; k -= 1) {
        const p = people[k],
          lead = parts.get(p)?.lead;
        if (gone.has(p) || (lead && gone.has(lead))) people.splice(k, 1);
      }
    for (
      let k = 0;
      k < 6 && !street?.shut?.() && people.length < (state.learning || state.dressing ? want * 0.6 : want);
      k += 1
    )
      arrive(state.filled < want * 1.5 && (state.rule !== null || uni.uT.value - state.since < FIRST));
    if (state.filled < want * 1.5) state.filled += 6;
    state.frame += 1;
    draw.begin();
    for (const b of herd) {
      const open = (x: number, y: number): boolean => !world.solid(x, y) && may(world, x, y, b.z, b),
        runs = bolt(b, uni.uT.value, dt, open),
        walks = !runs && grazes(b, uni.uT.value, dt, open, chance),
        { acts } = all[b.kind],
        [first, count, beats, pace] = acts[runs ? "gallop" : walks ? "walk" : "stand"],
        z = runs || walks ? world.height(b.x, b.y) : null;
      if (z !== null) b.z = z;
      draw.put(b.kind, b.x, b.y, b.z, b.face - ALONG, 1, [first, count, walks ? (beats * AMBLES) / pace : beats, 0]);
    }
    state.goods?.begin();
    state.pack?.begin();
    const rush = world.rush?.() ?? null;
    state.rule?.begin(people, dt);
    if (state.frame % 60 === 0) aftermath.step(people);
    if (state.rule) aftermath.clear();
    const whole = dt;
    const going = dt > 0 ? Math.min(1, 8 / Math.max(8, Math.hypot(me.x - him.x, me.y - him.y) / dt)) / dt : 0;
    him.vx = (me.x - him.x) * going;
    him.vy = (me.y - him.y) * going;
    him.x = me.x;
    him.y = me.y;
    for (const p of people) {
      p.drawn = undefined;
      if ((p.act[7] ?? 0) > 0) p.act[7] = Math.max(0, p.act[7] - whole * FADES);
      if (p.shy && (p.shy.left -= whole) < 0) p.shy = undefined;
      const wasX = p.x,
        wasY = p.y,
        part =
          parts.get(p) ??
          (waiters.has(p) &&
          (state.rule?.of(p) ??
            street?.of(p) ??
            runaway.of(p) ??
            witness.of(p, { child: child(p), spared: spared(p), minds: false, lead: null }))
            ? leavesQueue(p)
            : undefined);
      if (
        part &&
        !state.rule &&
        !thinks(
          Math.hypot(p.x - me.x, p.y - me.y),
          state.frame,
          (part.lead ?? p).own,
          part.told !== undefined || part.asks !== undefined || part.does.act === "high" || part.dog !== undefined,
        )
      ) {
        part.owes = (part.owes ?? 0) + whole;
        carry(p, part);
        p.drawn = draw.put(
          p.kind,
          p.x,
          p.y,
          p.z,
          p.face,
          p.size,
          p.act,
          p.own,
          part.look,
          undefined,
          part.does.as === "old",
        );
        if (part.does.pack) hangs(p, 0, p.face);
        continue;
      }
      const dt = whole + (part?.owes ?? 0);
      if (part) part.owes = 0;
      if (part?.does.act === "high") {
        if (part.lead) {
          perches(p, part, part.lead, dt);
          continue;
        }
        part.does = { ...part.does, act: "led" };
        part.shown = "led";
        part.plays = "";
      }
      if (part && !part.lead && (backwards(part.does.act) || isHeld(part.does.act))) {
        part.does = { ...part.does, act: "walk" };
        part.asks = undefined;
        part.shown = doing(part.does, part.does.carry, rain).act;
        if (!part.told) part.plays = "";
      }
      const told = part
          ? (state.rule?.of(p) ??
            (state.rule ? null : aftermath.of(p)) ??
            street?.of(p) ??
            runaway.of(p) ??
            witness.of(p, {
              child: child(p),
              spared: spared(p),
              minds: part.kid || part.shown === "pram",
              lead: part.lead && child(p) ? (parts.get(part.lead)?.told ?? null) : null,
            }))
          : null,
        order = lays(
          p,
          part ? heeds(part.shown === "shoulders" ? "shoulders" : part.does.act, part.lead !== undefined, told) : told,
        ),
        low = part !== undefined && isLow(part.does.act),
        tied = part !== undefined && (part.does.act === "led" || isHeld(part.does.act));
      if (
        part &&
        !order &&
        !p.pace &&
        !part.lead &&
        (state.frame + p.own) % 40 === 0 &&
        over(part.habit, town.get().hour)
      ) {
        part.habit = "going home";
        part.mate = undefined;
        stroll(p, rain);
      }
      if (part && order) obey(p, part, order, rain);
      else if (part?.told) {
        part.told = undefined;
        part.plays = "";
      }
      if (part) clasps(p, part, order);
      const lead = part?.lead,
        flee = !order && rush && !lead && dodge(p.x, p.y, rush);
      if (!order && !p.pace && !lead && !low && (flee || p.shy || (!world.track?.(p.x, p.y, 0) && pushed(p))))
        stroll(p, rain);
      if (
        part &&
        !order &&
        !part.asks &&
        chance() < dt * LONG &&
        part.shown !== doing(part.does, part.does.carry, rain).act
      ) {
        part.shown = doing(part.does, part.does.carry, rain).act;
        part.plays = "";
      }
      const holds = order
        ? !order.pace
        : part &&
            part.shown !== "shoulders" &&
            !backwards(part.does.act) &&
            !low &&
            !isHeld(part.does.act) &&
            part.does.act !== "helps"
          ? scared(p, part, rush, !!flee, dt)
          : false;
      if (part) part.here = state.frame;
      if (lead) {
        p.way = lead.way;
        p.forth = lead.forth;
        p.s = lead.s;
      }
      if (part && lead && !tied) {
        if (backwards(part.does.act)) reports(p, part, lead, dt);
        else follows(p, part, lead, dt);
      } else if (part && lead) {
        const k = (part.keeps ??= keeps()),
          [a, b] = beside(lead, part.does.side, part.does.back);
        tucks(
          k,
          !world.solid(a, b) && !planted(a, b) && !world.track?.(a, b, 0.25) && may(world, a, b, p.z, p),
          uni.uT.value,
          dt,
        );
        const [side, back] = isHeld(part.does.act)
            ? [part.does.side, part.does.back]
            : slides(k, part.does.side, part.does.back, dt),
          { x, y, face } = keepUp(p, lead, side, back, dt, () => true);
        p.x = x;
        p.y = y;
        p.face = face;
        settle(p, dt);
      } else if (p.pace && !holds) {
        state.self = p;
        let w = ways[p.way];
        state.gx = state.gy = 0;
        for (let tries = 0; tries < 12 && !order?.to; tries += 1) {
          const [x, y, dx, dy] = spot(w, p.forth ? p.s : w.long - p.s, goalAt),
            sign = p.forth ? 1 : -1;
          state.gx = x + dy * sign * p.side - p.x;
          state.gy = y - dx * sign * p.side - p.y;
          state.headed = Math.atan2(dy * sign, dx * sign);
          if ((state.gx * dx + state.gy * dy) * sign > Math.max(1, 0.9 * Math.abs(state.gx * dy - state.gy * dx)))
            break;
          p.s += 0.35;
          if (p.s > w.long) {
            next(p, order?.from);
            w = ways[p.way];
          }
        }
        if (order?.to) [state.gx, state.gy] = order.to;
        const far = Math.hypot(state.gx, state.gy) || 1;
        state.gx /= far;
        state.gy /= far;
        const walks = part && !order?.mount && !order?.backs && order?.ill === undefined ? part : null;
        if (flee) {
          state.gx += flee[0];
          state.gy += flee[1];
        }
        if (order?.from)
          push(p.x - order.from.x, p.y - order.from.y, passing(part?.track, uni.uT.value) ? 2.5 : 7, 1.6);
        if (!walks && !order?.mount) for (const q of about(p)) push(p.x - q.x, p.y - q.y, q.r + 0.75, 2.6);
        if (!walks && !order?.mount)
          for (const o of people)
            if (o !== p && Math.abs(o.x - p.x) < WIDEST && Math.abs(o.y - p.y) < WIDEST) {
              const other = parts.get(o);
              if (other?.lead !== p)
                push(
                  p.x - o.x,
                  p.y - o.y,
                  berth(
                    { walks: o.pace > 0, lies: other?.told?.lies === true || isLow(other?.shown ?? "") },
                    order?.ill !== undefined,
                  ),
                  1.3,
                );
            }
        if (p.shy) [state.gx, state.gy] = clears(state.gx, state.gy, p, p.shy);
        const runs =
          part && order && told?.act === "jog" && !order.into
            ? (part.track = track(part.track, p.x, p.y, uni.uT.value, p.own))
            : null;
        if (runs && closed(runs, uni.uT.value) && !order?.to) back(p);
        const want = Math.atan2(state.gy, state.gx) + (runs ? veer(runs, uni.uT.value) : 0),
          goal = runs ? (headingTo(p.x, p.y, want, p.face, open) ?? want) : want,
          left = wrap(goal - p.face);
        if (walks) {
          const g = walks.gait,
            t = uni.uT.value,
            own = Math.min(
              SLOWED[walks.shown] ?? Infinity,
              order?.pace ?? (p.shy ? Math.max(HEEDS, p.pace) : p.pace * (flee ? 1.7 : 1)),
            ),
            pace = own * (order || p.shy ? 1 : tarries(walks.lag)),
            toHim =
              order?.to !== undefined &&
              (me.x - p.x) * state.gx + (me.y - p.y) * state.gy > 0.7 * Math.hypot(me.x - p.x, me.y - p.y);
          state.self = p;
          if (!order && !flee) {
            if (gives(g, t, p.own, side) === "back") {
              back(p);
              state.headed += Math.PI;
            }
          } else g.round = 0;
          const way = g.round ? skirts(g, state.headed, dt, leads) : goal,
            walls = !order?.into,
            free = pace > ENDS ? among(p, walks, way, pace, me.lift < 3 && !toHim ? HIM : 0, walls) : NOWAY;
          p.face = paces(
            g,
            p.face,
            way,
            pace,
            free.x,
            free.y,
            t,
            dt,
            !order && walks.does.act === "lead" ? LEADS : Math.max(order ? 1.5 : 1, pace / 1.5),
            order?.to !== undefined || p.shy !== undefined,
          );
          walks.lag = 0;
          moves(p, g, g.v, dt, walls, !order || order.into === true);
        } else if (part && order?.mount) {
          const g = part.gait,
            pace = order.pace ?? 0,
            was = p.face;
          state.self = p;
          state.headed = Math.atan2(state.gy, state.gx);
          if (pace > ENDS) state.headed = picks(p.x, p.y, state.headed, p.face, g.v, clearOf);
          const free = pace > ENDS ? among(p, part, state.headed, pace, me.lift < 3 ? HORSE : 0, true) : NOWAY,
            along = Math.hypot(free.x, free.y);
          p.face = canters(g, p.face, along > ENDS ? Math.atan2(free.y, free.x) : state.headed, along, dt);
          (part.hoofs ??= { now: "stand", was: "stand", turns: 0 }).turns = dt > 0 ? (p.face - was) / dt : 0;
          const to = g.v
            ? slips(
                p.x,
                p.y,
                Math.cos(p.face) * g.v * dt,
                Math.sin(p.face) * g.v * dt,
                clearOf(p.x, p.y) ? clearOf : open,
              )
            : null;
          if (to) {
            p.x = to[0];
            p.y = to[1];
            if (!to[2]) g.v *= 1 - Math.min(1, dt * 5);
          } else g.v = 0;
          settle(p, dt);
        } else {
          const nimble = (order?.from ? 7 : 2.8) * dt;
          p.face += Math.max(-nimble, Math.min(nimble, left));
          const go =
            (order?.backs ? -1 : 1) *
            (order?.pace ?? p.pace * (flee ? 1.7 : 1)) *
            dt *
            (Math.abs(left) > 1.2 ? 0.35 : 1);
          const nx = p.x + Math.cos(p.face) * go,
            ny = p.y + Math.sin(p.face) * go;
          if (may(world, nx, ny, p.z, p) && !(order && !order.into && world.solid(nx, ny) && !world.solid(p.x, p.y))) {
            p.x = nx;
            p.y = ny;
          } else p.side *= 0.5;
          settle(p, dt);
        }
      }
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
    street?.placed?.();
  };
  const herd: Loose[] = [],
    trod = [0, 1, 0, 0, 0, 1, 0, 0] as Person["act"];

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
      lays = to;
    },
    hire: draw.hire,
    beast: draw.beast,
    rule: (to: Rule | null): void => {
      state.rule = to;
      if (to) putDown();
      afresh();
    },
    minds: (to: Rule): void => {
      street = to;
    },
  };
};
export type Folk = Awaited<ReturnType<typeof folk>>;
