import { lights } from "../chrome/lights";
import { covered } from "../player/cover.ts";
import { crouched } from "../player/crouch.ts";
import { me, uni } from "../core/core";
import { happen } from "../core/happens.ts";
import { byGrave } from "./grave.ts";
import { atPeace } from "./peace.ts";
import type { Folk, Order, Person } from "../people/folk";
import { past } from "../core/past";
import { REINED } from "../people/gait.ts";
import { headingTo } from "../people/steer";
import table from "../people/wardrobe.json" with { type: "json" };
import {
  apart,
  aside,
  type Chase,
  departs,
  duty,
  pointed,
  type Duty,
  type Force,
  gait,
  gripped,
  missing,
  post,
  RING,
  ROOMY,
  sees,
  type Spot,
  waitsRound,
} from "./chase.ts";
import type { Part } from "../games/zombies/gun.ts";
import { health, odds, where } from "./health.ts";
import { AIMS, sidearms } from "./sidearms.ts";
import { tackle } from "./law.ts";
import { armoured, shielded, tactical } from "./squad.ts";
import { shields } from "./shields.ts";
import { mayShoot, place, type Post, siege } from "./siege.ts";
import { centre, type Middle, type Place, places, roundTo, settled } from "./round.ts";
import { type Dive, grabs, jumps, lying, meets, rein, type Riding, rider, SADDLE, tasks } from "./tackle.ts";
import type { Site } from ".";
import type { whistle } from "./whistle.ts";

interface Beat {
  /** When he asked for the weapon to be put away, in a house. */ asked?: number;
  does: Duty;
  since: number;
  heading: number;
  sees: boolean;
  looks: number;
  rides: boolean;
  far: number;
  fell: number;
  struck: number;
  shoots: number;
  fired: number /** How he comes down on somebody, and from how high. */;
  dive?: Dive & {
    high: number /** Which way he falls under him. */;
    falls: number;
  } /** When he was last on his feet again after that. */;
  up: number;
  task: Riding /** When he got off his horse, and on which side. */;
  off?: { since: number; side: 1 | -1 } /** Since when he is at his place round him. */;
  stands?: number /** Where he waits while the other one is in a house. */;
  waits?: Spot & { face: number };
}
/** Whether anybody may take hold of him yet, and whether he is on something that rolls. */
export interface Him {
  may: boolean;
  rolls: boolean /** A car or a drone sees him. */;
  also?: boolean /** Seconds since any of them saw him. */;
  lost?: number /** The share of the distance from which he is noticed. */;
  noticed?: number /** He is in a house where he shot: the door they wait at. */;
  door?: Post | null /** Nobody shoots at empty hands in a house. */;
  holds?: boolean;
}
/** For those who come into a house: the door for the next one, or null while nobody is due, and the way round the walls to him. */
export interface Room {
  enters: (on: number) => (Spot & { z: number; face: number }) | null;
  way: (x: number, y: number) => number | null /** One of them asks him to put the weapon away. */;
  asks: (p: Person) => void;
}
const SUIT = "serge-3",
  LOOKS = 0.2,
  NEXT = 1.4,
  HALF = 0.7,
  THERE = 2.5,
  CALLS = 9,
  ROOM = 3.4,
  HOOVES = 1.5,
  BESIDE = 1.1,
  DAZED = 1.8,
  JOLTS = 0.55,
  FARTHER = 1.7,
  RESTS = 4,
  SWAYS = 0.6,
  RUSHES = 7,
  LANDS = 0.55,
  SLIDES = 14,
  WALKS = 1.4,
  KNEELS = 0.55,
  HIPS = 0.7,
  NEARLY = 0.25,
  KEEPS = 1.8,
  LETS = 3,
  CHILD = 5,
  COMES = 4.5,
  STAYS = 0.6,
  BEHIND = 85,
  FOLLOWS = 12,
  JUMPED = 60,
  STEPS = 0.5,
  /** So many seconds out of sight and nobody knows where he is; then they come so near to where he was. */ HIDDEN = 3,
  NEARBY = 25,
  /** How high over the ground he holds the gun. */ MUZZLE = { foot: 1.4, horse: 2.4 };
export const officers = async (
  stage: Pick<Site, "free" | "view" | "throws" | "ground"> & {
    room?: Room;
    pose: () => ReturnType<Site["pose"]> & {
      /** How far he lies down, 0 to 1, and which way. */ flat?: number;
      way?: number;
    };
    crowd: () => Folk;
    fallen: (p: Person) => boolean;
    serves: (p: Person) => boolean;
  },
  rules: Chase,
  comes: readonly Force[],
  sound: ReturnType<typeof whistle>,
) => {
  const crowd = stage.crowd(),
    who = await Promise.all(table.officers.map((body) => crowd.hire(body, SUIT))),
    horse = stage.room ? -1 : await crowd.beast("horse");
  await crowd.learn("officer-1");
  await crowd.learn("rider-1");
  await crowd.learn("tackle-1");
  const armed = stage.view ? await sidearms(stage.view.scene, crowd) : null,
    held = stage.view && !stage.room ? shields(stage.view.scene) : null,
    wounds = new Map<Person, number>();
  const { fallen } = stage,
    all = comes.map(({ foot, horse: rides }) => ({ foot: 0, horse: foot + rides })),
    on = new Map<Person, Beat>(),
    home = new Map<Person, number>(),
    wall = (x: number, y: number): boolean => !stage.free(x, y);
  let flees = false,
    waits = 0,
    turn = 0,
    hand: number | null = null,
    last: Spot = { x: me.x, y: me.y },
    called = -99,
    beat = 0;
  const mounted: Pick<Order, "act" | "mount" | "keep"> = { act: "horse", mount: { kind: horse }, keep: true };
  /** How he moves, and how fast that is; whether he rolls; and when somebody last jumped at him. */
  const his = { x: me.x, y: me.y, vx: 0, vy: 0, pace: 0, way: 0, rolls: false, fast: false },
    fresh = (rides: boolean, heading: number): Beat => ({
      does: "walks",
      since: uni.uT.value,
      heading,
      sees: false,
      looks: 0,
      rides,
      far: Infinity,
      fell: -Infinity,
      struck: -Infinity,
      shoots: 0,
      fired: -Infinity,
      up: -Infinity,
      task: rider(uni.uT.value),
    });
  let jumped = -Infinity;
  /** The places round him while he stands or lies there, and who has which. */
  let ring: { him: Middle; all: Place[]; of: Map<Person, number> } | null = null;
  const gathers = (t: number, still: boolean): void => {
    const { flat = 0, way = 0 } = stage.pose(),
      lies = flat > HALF,
      who =
        lies || still
          ? [...on]
              .filter(
                ([, b]) =>
                  !b.rides &&
                  b.far < COMES &&
                  t - b.fell >= DAZED &&
                  !(b.off && t - b.off.since < SADDLE.takes) &&
                  (!b.dive || b.dive.got !== null),
              )
              .sort((a, b) => a[1].far - b[1].far)
              .map(([p]) => p)
          : [];
    if (!who.length) {
      ring = null;
      return;
    }
    const pins = who.find((p) => on.get(p)?.dive),
      was = ring,
      first = pins ?? (was && [...was.of].find(([, k]) => k === 0)?.[0]) ?? who[0];
    const side = was?.him.lies
        ? was.him.side
        : (first.y - me.y) * Math.cos(way) - (first.x - me.x) * Math.sin(way) < 0
          ? -1
          : 1,
      him: Middle = {
        x: me.x,
        y: me.y,
        way: lies ? way : was && !was.him.lies ? was.him.way : Math.atan2(first.y - me.y, first.x - me.x),
        lies,
        side,
      };
    const all = places(him),
      had = pins
        ? new Map([...(was?.of ?? [])].filter(([p, k]) => p !== pins && k !== 0)).set(pins, 0)
        : (was?.of ?? new Map<Person, number>());
    ring = { him, all, of: settled(who, all, had, him, stage.free) };
  };
  const follow = (dt: number, rolls: boolean): void => {
    const far = Math.hypot(me.x - his.x, me.y - his.y),
      k = Math.min(1, dt * FOLLOWS),
      real = dt > 0 && far / dt < JUMPED ? 1 / dt : 0;
    his.vx += ((me.x - his.x) * real - his.vx) * k;
    his.vy += ((me.y - his.y) * real - his.vy) * k;
    his.x = me.x;
    his.y = me.y;
    his.pace = Math.hypot(his.vx, his.vy);
    if (his.pace > STEPS) his.way = Math.atan2(his.vy, his.vx);
    his.rolls = rolls;
    his.fast = rolls && his.pace > rules.brisk;
  };
  const speedOf = (p: Person): number => crowd.parts.get(p)?.gait.v ?? 0;
  /** Off the horse, on the side where he is wanted. It stands there, or runs on when he has jumped. */
  const getsOff = (p: Person, b: Beat, bolts: boolean): void => {
    const t = uni.uT.value,
      side = (me.y - p.y) * Math.cos(p.face) - (me.x - p.x) * Math.sin(p.face) < 0 ? -1 : 1;
    crowd.herd.push({
      kind: horse,
      x: p.x,
      y: p.y,
      z: p.z,
      face: p.face,
      ...(bolts && { bolts: { since: t, way: p.face } }),
    });
    b.rides = false;
    b.off = { since: bolts ? -Infinity : t, side };
    if (bolts) sound.whinny(heard(p));
  };
  const riders = who.filter((id) => id.startsWith("Male"));
  const heard = (p: Spot) => {
    const dx = p.x - me.x,
      dy = p.y - me.y;
    return { left: Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(dx, dy) };
  };
  const call = (p: Spot): void => {
    const t = uni.uT.value;
    if (t - called < CALLS) return;
    called = t;
    sound.call(heard(p));
  };
  /** When nobody knows where he is, they come to where he was, and not beside him. */
  const send = (rides: boolean, hidden: boolean): void => {
    const at = post(
      crowd.people.filter(
        (p) => !crowd.child(p) && !on.has(p) && (!hidden || Math.hypot(p.x - me.x, p.y - me.y) > rules.arrives * 0.6),
      ),
      hidden ? last : me,
      me.look,
      hidden ? NEARBY : rules.arrives,
      [...on.keys()],
    );
    if (!at) return;
    const face = Math.atan2(me.y - at.y, me.x - at.x),
      from = rides ? riders : who,
      p = crowd.alight(from[turn % from.length], { x: at.x, y: at.y, z: at.z, face }, "officer");
    if (!p) return;
    turn += 1;
    on.set(p, fresh(rides, face));
    called = -99;
    call(p);
  };
  const into = (): void => {
    const at = stage.room?.enters(on.size),
      p = at ? crowd.alight(who[turn % who.length], at, "officer") : null;
    if (!p || !at) return;
    turn += 1;
    on.set(p, fresh(false, at.face));
    call(p);
  };
  /** They stand round the door of the house he is in. He sees nobody who is far from it, so whoever is there is put before it at once. */
  const guard = (door: Post, leaves: number): void => {
    const { foot, horse: many } = comes[Math.min(comes.length, leaves) - 1],
      place1 = (k: number, rides: boolean): Spot & { face: number } => {
        const at = place(door, k, rides);
        return stage.free(at.x, at.y) ? at : place(door, k, !rides);
      };
    ring = null;
    hand = null;
    for (let k = on.size; k < foot + many; k += 1) {
      const rides = past() || k >= foot,
        at = place1(k, rides),
        from = rides ? riders : who,
        p = crowd.alight(from[turn % from.length], { ...at, z: stage.ground(at.x, at.y) }, "officer");
      if (!p) break;
      turn += 1;
      on.set(p, fresh(rides, at.face));
    }
    let k = 0;
    for (const [p, b] of on) {
      const at = place1(k, b.rides);
      k += 1;
      b.dive = undefined;
      b.does = "walks";
      b.waits = at;
      if (Math.hypot(p.x - at.x, p.y - at.y) > siege.jumps) {
        Object.assign(p, { ...at, z: stage.ground(at.x, at.y) });
        b.heading = at.face;
      }
    }
  };
  /** Whoever came on foot walks on like everybody else; a rider turns and rides off until nobody can see him go. */
  const part = (): void => {
    ring = null;
    for (const [p, b] of on) if (b.rides) home.set(p, Math.atan2(p.y - me.y, p.x - me.x));
    on.clear();
    lights.now = [];
    hand = null;
  };
  return {
    /** What the officers see and do now; `held` is since when a hand lies on his shoulder. */
    step: (
      dt: number,
      leaves: number,
      here: boolean,
      speed: number,
      { may, rolls, also = false, lost = 0, noticed = 1, door = null, holds = false }: Him = {
        may: false,
        rolls: false,
      },
    ): {
      seen: boolean;
      held: number | null /** Somebody has brought him down and is over him. */;
      floored: boolean;
      arrows: number[];
      hits: Part[];
    } => {
      const t = uni.uT.value,
        there = new Set(crowd.people);
      for (const p of on.keys()) if (!there.has(p)) on.delete(p);
      for (const p of home.keys()) if (!there.has(p)) home.delete(p);
      follow(dt, rolls);
      if (leaves && !here && door) guard(door, leaves);
      else if (here) for (const b of on.values()) b.waits = undefined;
      if (!leaves || !here) {
        if (on.size && !(leaves && door)) part();
        return { seen: false, held: null, floored: false, arrows: [], hits: [] };
      }
      if (!on.size && lost < HIDDEN) last = { x: me.x, y: me.y };
      for (const p of crowd.people)
        if (
          !on.has(p) &&
          !home.has(p) &&
          !fallen(p) &&
          (stage.serves(p) || crowd.nameOf(p).endsWith(SUIT)) &&
          Math.hypot(p.x - me.x, p.y - me.y) < rules.eyes
        )
          on.set(p, fresh(false, p.face));
      const horses = [...on.values()].filter((b) => b.rides).length,
        next =
          (waits -= dt) < 0 && !stage.room
            ? past()
              ? missing(all, leaves, { foot: 0, horse: on.size })
              : missing(comes, leaves, { foot: on.size - horses, horse: horses })
            : null;
      if (stage.room && waits < 0) {
        waits = NEXT;
        into();
      }
      if (next) {
        waits = NEXT;
        send(next === "horse", lost > HIDDEN);
      }
      let seen = false,
        near = false,
        floored = false;
      const high = me.lift + (stage.pose().air?.over ?? 0),
        slow = his.pace < tackle.least;
      const hits: Part[] = [];
      flees = speed > rules.escapes;
      for (const [p, b] of on) {
        const far = (b.far = Math.hypot(p.x - me.x, p.y - me.y));
        if ((b.looks -= dt) < 0) {
          b.looks = LOOKS;
          b.sees = sees(p, me, rules.eyes * noticed, wall);
        }
        seen ||= b.sees;
        if (t - b.fell < DAZED) {
          b.does = "walks";
          b.dive = undefined;
          continue;
        }
        const g = crowd.parts.get(p)?.gait,
          dive = b.dive,
          lies = lying(dive, t, tackle);
        if (dive && lies) {
          b.does = "runs";
          if (lies === "flies" && grabs(dive, p, me, high, t, tackle) && !floored) {
            const x = his.vx * 0.4 + Math.cos(dive.way) * 2.4,
              y = his.vy * 0.4 + Math.sin(dive.way) * 2.4;
            if (stage.throws(x, y, 1.1, Infinity)) {
              dive.got = t;
              dive.falls = Math.atan2(y, x);
              sound.thud();
            }
          }
          if (g && lies !== "flies") g.v = Math.max(0, g.v - SLIDES * dt);
          if (dive.got !== null) {
            if (far > LETS) {
              b.dive = undefined;
              b.up = t;
            } else near = floored = seen = true;
          }
          continue;
        }
        if (dive) {
          b.dive = undefined;
          b.up = t;
        }
        if (b.off && far > rules.eyes && !b.sees) {
          on.delete(p);
          continue;
        }
        /** Left so far behind that somebody else is nearer: he rides home. */
        if (b.rides && far > BEHIND && !b.sees) {
          home.set(p, Math.atan2(p.y - me.y, p.x - me.x));
          on.delete(p);
          continue;
        }
        if (b.off && t - b.off.since < SADDLE.takes) {
          const by = (b.off.side * SADDLE.aside * dt) / SADDLE.takes;
          p.x -= Math.sin(b.heading) * by;
          p.y += Math.cos(b.heading) * by;
          continue;
        }
        if (b.rides) {
          const c = Math.cos(his.way),
            s = Math.sin(his.way),
            x = p.x - me.x,
            y = p.y - me.y,
            v = g?.v ?? 0;
          b.task = tasks(b.task, {
            t,
            fast: his.fast && b.sees,
            speed: his.pace,
            gallops: rules.gallops,
            along: x * c + y * s,
            off: y * c - x * s,
            stops: (v * v) / (2 * REINED),
            taken:
              leaves < 2 ||
              [...on.values()].some(
                (o) => o !== b && o.rides && (o.task.does === "passes" || o.task.does === "blocks"),
              ),
            me,
            way: his.way,
          });
          if (!rolls && b.sees && me.lift < THERE && his.pace < SADDLE.least && far < SADDLE.near && v < SADDLE.slow) {
            getsOff(p, b, false);
            continue;
          }
        }
        if (
          may &&
          !rolls &&
          b.sees &&
          high < tackle.clears &&
          !floored &&
          t - jumped > tackle.next &&
          t - b.up > tackle.again
        ) {
          const way = jumps(
            p,
            me,
            his.vx,
            his.vy,
            b.rides ? { ...tackle, from: SADDLE.from, least: SADDLE.least } : tackle,
          );
          if (way !== null) {
            const from = b.rides ? SADDLE.high : 0;
            if (b.rides) getsOff(p, b, true);
            b.dive = { since: t, way, got: null, high: from, falls: way };
            b.heading = way;
            jumped = t;
            call(p);
            continue;
          }
        }
        const now = duty(
          { leaves, far, since: b.since, t, sees: b.sees, rides: b.rides },
          rules,
          armed && !shielded(p) && (rolls || far > RUSHES) && (!stage.room || holds) && !atPeace(me)
            ? health.aim
            : null,
        );
        if (now.does === "aims" && b.does !== "aims") {
          const settles = health.aim.settles * (0.7 + Math.random() * 0.6);
          if (stage.room && b.asked === undefined) {
            b.asked = t;
            stage.room.asks(p);
          }
          b.shoots = b.asked === undefined ? t + settles : mayShoot(t, settles, b.asked);
        }
        /** A rider shoots at a gallop too, from farther away and not as well. */
        const rides =
          b.rides &&
          armed !== null &&
          !atPeace(me) &&
          b.sees &&
          leaves >= health.aim.leaves &&
          far < health.aim.range * FARTHER;
        if (rides && b.shoots < t - RESTS) b.shoots = t + health.aim.settles * (0.7 + Math.random() * 0.6);
        else if ((rides || (now.does === "aims" && b.does === "aims")) && t > b.shoots && t - b.struck > JOLTS) {
          b.shoots = t + health.aim.each * (0.6 + Math.random() * 0.8);
          b.fired = t;
          sound.shot(heard(p));
          if (Math.random() < odds(far, speed) * crouched().hit * (rides ? SWAYS : 1)) {
            const part = where(Math.random());
            if (!covered([p.x, p.y, p.z + (rides ? MUZZLE.horse : MUZZLE.foot)], part)) hits.push(part);
          } else if (!byGrave(me)) happen("close", "shot");
        }
        if (now.does !== b.does && now.does === "hails") call(p);
        if (now.does !== b.does || (now.does !== "catches" && now.does !== "aims")) b.since = now.since;
        b.does = now.does;
        near ||= now.does === "catches" && !his.fast && (rolls || (slow && !b.rides));
      }
      const loud = [...on].filter(([, b]) => b.rides && b.does === "runs").sort((a, b) => a[1].far - b[1].far)[0];
      if (loud && (beat -= dt * speedOf(loud[0])) < 0) {
        beat = HOOVES;
        sound.hooves(heard(loud[0]), HOOVES / rules.gallops);
      }
      gathers(t, slow && !flees && !rolls && high < THERE);
      if (seen || also) last = { x: me.x, y: me.y };
      lights.now = stage.room ? [...lights.now, ...on.keys()] : [...on.keys()];
      hand = gripped(hand, near, t);
      return {
        seen,
        held: hand,
        floored,
        arrows: pointed([...on].map(([p, { far }]) => ({ p, far })))
          .map(({ p }) => aside(me, me.look, p, HALF))
          .filter((a) => a !== null),
        hits,
      };
    },
    order: (p: Person): Order | null => {
      const b = on.get(p);
      if (!b) {
        const way = home.get(p);
        if (way !== undefined) {
          const at = headingTo(p.x, p.y, way, p.face, stage.free) ?? way;
          return { ...mounted, pace: 1.62, to: [Math.cos(at), Math.sin(at)], gone: departs(me, p, wall) };
        }
        for (const [o, { rides, heading }] of on) {
          const dx = p.x - o.x,
            dy = p.y - o.y;
          if (
            rides &&
            speedOf(o) > STEPS &&
            dx * dx + dy * dy < ROOM * ROOM &&
            dx * Math.cos(heading) + dy * Math.sin(heading) > -BESIDE
          ) {
            const left = dy * Math.cos(heading) - dx * Math.sin(heading) >= 0 ? 1 : -1;
            return { act: "jog", pace: 2.8, to: [-Math.sin(heading) * left, Math.cos(heading) * left] };
          }
        }
        return null;
      }
      if (uni.uT.value - b.fell < DAZED) return { act: "startle", since: b.fell, keep: true };
      if (!b.rides && uni.uT.value - b.struck < JOLTS) return { act: "jolt", since: b.struck, keep: true };
      const t = uni.uT.value,
        stands = (way: number): Pick<Order, "pace" | "to"> => {
          b.heading = way;
          return { pace: 0.02, to: [Math.cos(way), Math.sin(way)] };
        },
        ahead = (): [number, number] => [Math.cos(b.heading), Math.sin(b.heading)];
      if (b.dive) {
        const { since, way, got, high, falls } = b.dive,
          passed = t - since,
          lies = lying(b.dive, t, tackle),
          left = Math.max(0, 1 - passed / tackle.lasts),
          lands = since + LANDS;
        if (lies === "flies")
          return {
            act: "dives",
            since,
            pace: tackle.flies,
            to: ahead(),
            keep: true,
            high: high * (1 - (1 - left) ** 2),
          };
        if (got !== null && passed > LANDS) {
          const c = Math.cos(falls),
            s = Math.sin(falls),
            hipX = me.x + c * HIPS,
            hipY = me.y + s * HIPS,
            side = (p.y - hipY) * c - (p.x - hipX) * s < 0 ? -1 : 1,
            x = hipX - s * side * KNEELS - p.x,
            y = hipY + c * side * KNEELS - p.y,
            far = Math.hypot(x, y),
            there = far < NEARLY;
          b.heading = there ? Math.atan2(-c * side, s * side) : Math.atan2(y, x);
          return {
            act: "pins",
            since: lands,
            pace: there ? 0.02 : Math.min(LETS, far * 4),
            to: ahead(),
            keep: true,
            lies: true,
          };
        }
        if (lies === "rises")
          return { act: "gets-up", since: since + tackle.lasts + tackle.down, ...stands(way), keep: true, lies: true };
        if (lies)
          return passed < LANDS
            ? { act: "dives", since, ...stands(way), keep: true, lies: true }
            : { act: "sprawls", since: lands, ...stands(way), keep: true, lies: true };
      }
      if (b.off && t - b.off.since < SADDLE.takes) {
        const u = (t - b.off.since) / SADDLE.takes;
        return { act: "stand", ...stands(b.heading), keep: true, high: SADDLE.high * (1 - u * u) };
      }
      if (b.waits) {
        const { x, y, face } = b.waits,
          far = Math.hypot(x - p.x, y - p.y),
          rides = b.rides ? mounted : { keep: true };
        if (far < STAYS) return { act: "stand", ...rides, ...stands(face) };
        b.heading = headingTo(p.x, p.y, Math.atan2(y - p.y, x - p.x), b.heading, stage.free) ?? b.heading;
        return { act: far > THERE ? "jog" : "walk", ...rides, pace: far > THERE ? rules.jogs : WALKS, to: ahead() };
      }
      const mine = ring?.of.get(p);
      if (ring && mine !== undefined) {
        const at = ring.all[mine],
          far = Math.hypot(at.x - p.x, at.y - p.y);
        if (far < (b.stands === undefined ? NEARLY : STAYS)) {
          b.stands ??= t;
          return {
            ...(at.holds
              ? { act: ring.him.lies ? "pins" : "catches", since: b.stands, lies: ring.him.lies }
              : { act: "stand" }),
            ...stands(at.face),
            keep: true,
          };
        }
        b.stands = undefined;
        const to = roundTo(p, centre(ring.him), at),
          way = Math.atan2(to.y - p.y, to.x - p.x),
          pace = Math.max(STEPS, Math.min(rules.jogs, far * 2.5));
        b.heading = headingTo(p.x, p.y, way, b.heading, stage.free) ?? way;
        return { act: pace > WALKS + 1 ? "jog" : "walk", pace, to: ahead(), keep: true };
      }
      b.stands = undefined;
      const goal = b.sees ? me : last,
        dx = goal.x - p.x,
        dy = goal.y - p.y,
        straight = Math.atan2(dy, dx),
        mates = [...on].filter(([o, { rides }]) => o !== p && rides === b.rides),
        slow = his.pace < tackle.least;
      if (Math.hypot(dx, dy) < THERE && !b.sees) {
        last = { x: p.x + Math.cos(b.heading) * 9, y: p.y + Math.sin(b.heading) * 9 };
      }
      if (b.rides) {
        if (b.task.there && b.task.does === "blocks") return { ...mounted, ...stands(b.task.way) };
        if (b.does === "catches" && his.rolls && !his.fast) return { ...mounted, ...stands(straight) };
        if (
          b.sees &&
          slow &&
          waitsRound(
            b.far,
            mates.map(([, o]) => o.far),
            RING.horse,
          )
        )
          return { ...mounted, ...stands(straight) };
        const at =
          his.fast && b.sees
            ? rein(b.task, p, me, his.way, his.pace, rules)
            : { way: straight, pace: gait(b.far, b.sees, his.rolls ? 0 : his.pace, rules) };
        if (b.sees && !his.fast && !slow && !his.rolls) {
          const to = meets(p, me, his.vx, his.vy, Math.max(rules.trots, at.pace));
          at.way = Math.atan2(to.y - p.y, to.x - p.x);
        }
        const others: Spot[] = mates.map(([o]) => o);
        for (const o of crowd.people)
          if (crowd.child(o) && Math.abs(o.x - p.x) < CHILD && Math.abs(o.y - p.y) < CHILD) others.push(o);
        const to = { x: p.x + Math.cos(at.way) * CHILD, y: p.y + Math.sin(at.way) * CHILD };
        b.heading =
          headingTo(p.x, p.y, others.length ? apart(p, to, others, ROOMY.horse) : at.way, b.heading, stage.free) ??
          b.heading;
        return { ...mounted, pace: Math.max(0.02, at.pace), to: ahead() };
      }
      if (b.does === "aims") return { act: AIMS, ...stands(straight), keep: true };
      if (b.does === "hails" || (b.does === "catches" && slow))
        return { act: b.does === "hails" ? "hail" : "catches", since: b.since, ...stands(straight), keep: true };
      const runs = b.does === "runs" || b.does === "catches",
        may = t - jumped > tackle.next && t - b.up > tackle.again,
        /** Who may not jump yet stays right behind him. */ pace =
          runs && !may && b.sees && !slow
            ? Math.max(0.02, Math.min(rules.runs, his.pace + (b.far - KEEPS) * 2))
            : runs
              ? rules.runs
              : b.far > rules.strolls || !slow
                ? rules.jogs
                : rules.walks,
        to = b.sees && !slow ? meets(p, me, his.vx, his.vy, pace) : goal,
        way = Math.atan2(to.y - p.y, to.x - p.x);
      const round = b.far > THERE ? (stage.room?.way(p.x, p.y) ?? null) : null;
      b.heading =
        round ??
        headingTo(
          p.x,
          p.y,
          mates.length
            ? apart(
                p,
                to,
                mates.map(([o]) => o),
                ROOMY.foot,
              )
            : way,
          b.heading,
          stage.free,
        ) ??
        b.heading;
      return { act: pace > WALKS + 1 ? "jog" : "walk", pace, to: ahead(), keep: true };
    },
    horse,
    riders: (): Person[] => [...on].filter(([, b]) => b.rides).map(([p]) => p),
    /** Pulled off his horse: he stands beside it for a moment and then runs on foot. */
    unhorse: (p: Person, to: Spot): void => {
      const b = on.get(p);
      if (!b) return;
      Object.assign(p, to);
      Object.assign(b, { rides: false, off: { since: -Infinity, side: 1 }, fell: uni.uT.value, does: "walks" });
      hand = null;
      sound.shout(heard(p), false);
      sound.whinny(heard(to));
    },
    /** A shot meets his horse: it throws him and runs, and he goes on by foot. */
    bolts: (p: Person, way: number): void => {
      const { x, y, z, face } = p,
        b = on.get(p),
        was = home.has(p);
      if (!b?.rides && !was) return;
      crowd.herd.push({ kind: horse, x, y, z, face, bolts: { since: uni.uT.value, way } });
      home.delete(p);
      Object.assign(p, { x: x - Math.sin(face) * BESIDE, y: y + Math.cos(face) * BESIDE });
      if (b) Object.assign(b, { rides: false, off: { since: -Infinity, side: 1 }, fell: uni.uT.value, does: "walks" });
      hand = null;
      sound.shout(heard(p), false);
      sound.whinny(heard({ x, y }));
      for (let k = 0; k < 6; k += 1)
        sound.hooves(heard({ x: x + Math.cos(way) * k * 5, y: y + Math.sin(way) * k * 5 }), 0.4 + k * 0.4);
    },
    /** A shot meets him: whether it is one too many. */
    hurt: (p: Person, part: Part, much = 1): boolean => {
      const left =
          (wounds.get(p) ?? health.full) - health.mountie[part] * much * armoured(p, crowd.nameOf(p), part, me),
        b = on.get(p);
      wounds.set(p, left);
      if (b) b.struck = uni.uT.value;
      return left <= 0;
    },
    /** After the crowd has moved: what they hold in their hands. */
    placed: (): void => {
      armed?.([...on].map(([p, { fired }]) => ({ p, fired })));
      held?.([...on.keys()].filter(shielded));
    },
    /** Shot: he stays where he falls, his horse is left standing, and somebody else is sent. */
    down: (p: Person): void => {
      if (on.get(p)?.rides || home.has(p))
        crowd.herd.push({
          kind: horse,
          x: p.x - Math.sin(p.face) * BESIDE,
          y: p.y + Math.cos(p.face) * BESIDE,
          z: p.z,
          face: p.face,
        });
      on.delete(p);
      home.delete(p);
      wounds.delete(p);
      hand = null;
    },
    is: (p: Person): boolean =>
      on.has(p) || home.has(p) || stage.serves(p) || crowd.nameOf(p).endsWith(SUIT) || tactical(crowd.nameOf(p)),
    /** They let him go. */
    leave: part,
  };
};
