import { pick } from "../cities/city";
import type * as THREE from "three";
import { alarm } from "../traffic/alarm.ts";
import { me, uni } from "../core/core";
import { sounds } from "../games/sounds.ts";
import { happen } from "../core/happens.ts";
import { iceAt } from "../rinks/ice";
import type { Under } from "../sound/steps.ts";
import { recorded } from "../sound/recorded.ts";
import { world } from "../core/world";
import { fauna, type Shown } from "./draw";
import {
  between,
  birds,
  type Flock,
  geese,
  type Ground,
  type Him,
  type Home,
  homes,
  inMonth,
  manyAt,
  type On,
  type Passer,
  settle,
  slot,
  steps,
} from "./flock.ts";
import { type Bite, mountOf, type Told } from "./temper.ts";
import table from "./wild.json" with { type: "json" };
import type { Person } from "../people/folk";
import { runaway } from "../street/runaway.ts";
import { byGrave } from "../taking/grave.ts";
import { awake, beasts, type Pack, prowls, type Range, settles, type Tells } from "./beasts.ts";
import { stemOf } from "./trunk.ts";
import { comesAt, inView, meets, STAYS, type View, type Visit, visiting } from "./visit.ts";
import { comesOut } from "../day/wait";
import { drey, habits, scurry, type Squirrel, type Tree, type Woods } from "./squirrel.ts";
import { poseOf } from "./pose.ts";
import { shapes } from "./loft.ts";

interface Post extends Tree {
  skirt?: number;
  low?: boolean;
  fence?: boolean;
}
/** What the animals ask the city. `people` are those of the crowd, who may walk into a flock or be chased by a goose. */
export interface City {
  height: (x: number, y: number) => number | null;
  wet: (x: number, y: number) => number | null;
  solid: (x: number, y: number) => boolean;
  posts: (x: number, y: number, room: number) => Post[];
  above: (ax: number, ay: number, bx: number, by: number) => number;
  deck: (x: number, y: number) => number | null;
  under: (
    x: number,
    y: number,
  ) => Under["on"] /** Whether it is grass or wood out in the open country, where no block is. */;
  country?: (
    x: number,
    y: number,
  ) => boolean /** What he rides, by its name in rides.json; true when only that much is known. */;
  riding: () => string | boolean | null /** Whether the map carries him somewhere now. */;
  trips?: () => boolean;
  people?: () => readonly Person[];
  child?: (p: Person) => boolean /** The trees of the block there, as they are drawn. */;
  grove?: (
    x: number,
    y: number,
  ) => { rows: Float32Array; type: Uint8Array } | undefined /** The bins near a place, for the raccoons. */;
  bins?: (
    x: number,
    y: number,
    room: number,
  ) => readonly {
    x: number;
    y: number;
  }[] /** What a goose can do to him: a step to the side, a wobble, off his ride. */;
  his?: {
    push: (dx: number, dy: number) => void;
    wobbles: (side: number) => void;
    spills: (vx: number, vy: number, up: number) => void;
    lies?: () => boolean;
  };
}
interface Point {
  x: number;
  y: number;
  z: number;
}
interface Skein {
  birds: Shown[];
  from: readonly [number, number];
  way: number;
  at: number;
  high: number;
  long: number;
  calls: number;
}
interface Drey {
  home: Home;
  all: Squirrel[];
  folk: readonly Passer[];
}
const /** What a heron stands in is so near the bank. */ BANK = 2.4,
  /** Out of his sight when their hour is over, or so far off, they are gone. */ LEAVES = 60,
  /** So long they are looked after when he has arrived, so long he stands before he is told of their hour, and so long a place is sought for them. */ GREETS = 4,
  TELLS = 1.2,
  SEEKS = 20,
  /** Faster than this he walks, and they are left alone. */ STROLLS = 0.8,
  SUNK = 0.97,
  LOOKS = 0.5,
  /** Numbers in one row of a grove, as in green/common.ts. */ ROW = 8,
  /** He staggers so many metres for so many seconds; SPILLS: the push that brings him off a bike, in m/s; the speed he had is added to it. By the War Memorial nobody is pecked. */ STEP = 0.6,
  STAGGERS = 0.28,
  SPILLS = 1.5,
  HUSH = 120,
  FORGETS = 1.4,
  LEVEL = 2.5,
  SHORE = 1.3,
  ROOM = 0.45,
  TIGHT = 0.25,
  JUMP = 45,
  HEARS = 60,
  OVER = 170,
  DARK = 0.6,
  CROWD = 13,
  SMALL = 90,
  TAU = Math.PI * 2,
  FLAPS = 3.6,
  LOUD: Partial<Record<string, "shot" | "crash">> = { shot: "shot", blast: "shot", crash: "crash" };

/** The wild animals of the city. He never hurts one: whatever comes at them, they are gone before it. */
export const wild = async (scene: THREE.Group | THREE.Scene, camera: THREE.Camera, city: City) => {
  const draws = await fauna(scene),
    { say, wants } = recorded(sounds()),
    flocks: Flock[] = [],
    dreys: Drey[] = [],
    packs: Pack[] = [],
    bangs: { x: number; y: number; kind: "shot" | "crash"; his: boolean }[] = [],
    tried = new Map<Home, number>(),
    none: Point[] = [];
  const shore = (x: number, y: number): boolean => city.wet(x, y) !== null && iceAt(x, y) === null,
    free = (x: number, y: number, room: number): boolean =>
      city.wet(x, y) === null &&
      !city.solid(x, y) &&
      city.deck(x, y) === null &&
      city.height(x, y) !== null &&
      !city.posts(x, y, room + 1).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + room);
  const bare = (x: number, y: number): boolean => {
    const on = city.under(x, y);
    return on === "bare" || (on === null && (city.country?.(x, y) ?? false));
  };
  const paved = (x: number, y: number): boolean => {
    const on = city.under(x, y);
    return on === "slab" || on === "way";
  };
  const grounds = new Map<string, Ground>(
    Object.entries(birds).map(
      ([
        of,
        {
          looks: [{ kind }],
          apart,
          does,
          wades,
        },
      ]) => {
        const banks = (x: number, y: number): boolean =>
            [0, 1, 2, 3, 4, 5].some(
              (k) => city.wet(x + Math.cos((k * TAU) / 6) * BANK, y + Math.sin((k * TAU) / 6) * BANK) === null,
            ),
          sinks = wades ?? shapes[kind].floats - shapes[kind].drop,
          room = Math.min(ROOM, apart);
        return [
          of,
          {
            fits: (x: number, y: number, on: On): boolean =>
              !does[on]
                ? false
                : on === "ice"
                  ? iceAt(x, y) !== null
                  : on === "water" && wades
                    ? shore(x, y) && banks(x, y)
                    : on === "water"
                      ? shore(x, y) &&
                        shore(x + SHORE, y) &&
                        shore(x - SHORE, y) &&
                        shore(x, y + SHORE) &&
                        shore(x, y - SHORE)
                      : (on === "lawn" ? bare(x, y) : paved(x, y)) && free(x, y, room),
            height: (x, y, on) => {
              if (on === "ice") return iceAt(x, y);
              if (on !== "water") return city.height(x, y);
              const z = city.wet(x, y);
              return z === null ? null : z - sinks;
            },
            clear: city.above,
          },
        ];
      },
    ),
  );
  const woods: Woods = {
    fits: (x, y) => city.under(x, y) === "bare" && free(x, y, TIGHT),
    height: city.height,
    trees: (x, y, room) => city.posts(x, y, room).filter((p) => p.skirt !== undefined),
    stem: ({ x, y }) => {
      const g = city.grove?.(x, y);
      if (g)
        for (let k = 0; k < g.type.length; k += 1)
          if (Math.abs(g.rows[k * ROW] - x) < 0.01 && Math.abs(g.rows[k * ROW + 1] - y) < 0.01)
            return stemOf(g.rows, k * ROW, g.type[k]);
      return null;
    },
  };
  const swims = (x: number, y: number): boolean =>
    shore(x, y) && shore(x + SHORE, y) && shore(x - SHORE, y) && shore(x, y + SHORE) && shore(x, y - SHORE);
  const ranges = new Map<string, Range>(
    Object.entries(beasts).map(
      ([
        of,
        {
          on,
          looks: [{ kind }],
        },
      ]) => {
        const wet = on.includes("water"),
          lawn = on.includes("lawn"),
          square = on.includes("square"),
          { floats, body } = shapes[kind],
          room = Math.max(TIGHT, -body[0][0]);
        return [
          of,
          {
            fits: wet ? swims : (x, y) => ((lawn && bare(x, y)) || (square && paved(x, y))) && free(x, y, room),
            height: wet
              ? (x, y) => {
                  const z = city.wet(x, y);
                  return z === null ? null : z - floats;
                }
              : city.height,
            bins: city.bins ?? (() => none),
          },
        ];
      },
    ),
  );
  const nowhere = (): boolean => false;
  let visit: Visit | null = null,
    saw = -1,
    t = 0,
    looked = -1,
    was = { x: me.x, y: me.y },
    speed = 0,
    speeds = { x: 0, y: 0 },
    season = "",
    skein: Skein | null = null,
    due = between(geese.skein?.first ?? [0, 0], Math.random);
  const way = (x: number, y: number, up = 0): { left: number; far: number } => {
    const dx = x - me.x,
      dy = y - me.y,
      flat = Math.hypot(dx, dy);
    return { left: flat < 1 ? 0 : 0.8 * Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(flat, up) };
  };
  const shoves = { x: 0, y: 0, left: 0 },
    { peck: { takes } = { takes: 0 } } = geese.chase ?? {};
  /** A goose has reached him. She takes a little of his health and never the last of it, see health.json. */
  const pecks = (what: Bite, x: number, y: number): void => {
    const from = way(x, y),
      dx = me.x - x,
      dy = me.y - y,
      far = Math.hypot(dx, dy) || 1,
      ux = dx / far,
      uy = dy / far;
    say("geese", from, { much: 1.1, rate: 1.12 });
    if (what === "paint") say("bumper tap", from, { much: 0.35 });
    if (what === "paint" || what === "hiss") return;
    if (what === "off the ride") city.his?.spills(ux * SPILLS, uy * SPILLS, 1.2);
    else if (mountOf(city.riding(), table.rides))
      city.his?.wobbles(Math.sign(uy * Math.cos(me.look) - ux * Math.sin(me.look)) || 1);
    else Object.assign(shoves, { x: ux * STEP, y: uy * STEP, left: STAGGERS });
    happen("pecked", what, takes);
  };
  const told =
    (sound: "geese" | "gull" | null): Told =>
    (what, x, y, at) => {
      if (what === "chased") {
        happen("chased", "goose", 1);
        return;
      }
      if (what === "scares") {
        if (at) runaway.from(at as Person, { x, y });
        return;
      }
      if (what !== "honk" && what !== "up") {
        pecks(what, x, y);
        return;
      }
      const from = way(x, y);
      if (sound && from.far < HEARS)
        say(sound, from, { much: what === "up" ? 0.8 : 0.5, rate: what === "up" ? 1 : 1.08 });
    };
  /** The tail of a beaver on the water, and a raccoon at a lid. */
  const rustles: Tells = (what, x, y) => {
    const from = way(x, y);
    if (what === "huff") {
      say("snort", from, { much: 2.2, rate: 0.62 });
      return;
    }
    if (from.far < HEARS)
      say(
        what === "slap" ? "sword body" : "blow metal",
        from,
        what === "slap" ? { much: 0.7, rate: 0.55 } : { much: 0.12, rate: 1.3 },
      );
  };
  const tells = new Map(Object.entries(birds).map(([of, { sound }]) => [of, told(sound)]));
  alarm.on(({ kind, x, y, by }) => {
    const loud = LOUD[kind];
    if (loud) bangs.push({ x, y, kind: loud, his: by === "player" });
  });
  wants("geese", "gull", "sword body", "blow metal", "snort");
  const loudAt = (x: number, y: number, { shot, crash }: { shot: number; crash: number }): number =>
    bangs.reduce(
      (a, b) => Math.min(a, Math.hypot(b.x - x, b.y - y) * (b.kind === "shot" ? 1 : shot / crash)),
      Infinity,
    );
  const rowOf = (
    of: string,
  ): Pick<typeof habits, "reach"> & Parameters<typeof manyAt>[0] & { hours: readonly number[] } =>
    birds[of] ?? beasts[of] ?? habits;
  const wakes = (month: number, hour: number, style: string): void => {
    const lost = (of: string, x: number, y: number): boolean =>
      Math.hypot(x - me.x, y - me.y) > rowOf(of).reach * FORGETS;
    for (let k = flocks.length - 1; k >= 0; k -= 1) {
      const {
        birds: [b],
        gone,
        home,
      } = flocks[k];
      if (lost(home.of, b.x, b.y) || (gone && b.mood !== "fly")) flocks.splice(k, 1);
    }
    for (let k = dreys.length - 1; k >= 0; k -= 1)
      if (!dreys[k].all.length || lost(dreys[k].home.of, dreys[k].home.at[0], dreys[k].home.at[1])) dreys.splice(k, 1);
    for (let k = packs.length - 1; k >= 0; k -= 1)
      if (!packs[k].all.length || lost(packs[k].home.of, packs[k].all[0].x, packs[k].all[0].y)) packs.splice(k, 1);
    const folk = city.people?.() ?? [],
      about = (x: number, y: number, z: number, r: number): readonly Passer[] =>
        folk.filter((p) => Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && Math.abs(p.z - z) < LEVEL);
    for (const f of flocks) {
      const [x, y] = f.home.at;
      f.folk = f.on === "water" || Math.hypot(x - me.x, y - me.y) > SMALL * 1.5 ? [] : about(x, y, f.birds[0].z, CROWD);
      if (f.folk.length && city.child) f.adults = f.folk.filter((p) => !city.child?.(p as Person));
      else f.adults = f.folk;
    }
    for (const d of dreys)
      d.folk =
        Math.hypot(d.home.at[0] - me.x, d.home.at[1] - me.y) > SMALL + d.home.r
          ? []
          : about(d.home.at[0], d.home.at[1], d.all[0]?.foot ?? 0, d.home.r + 10);
    for (const p of packs)
      p.folk =
        Math.hypot(p.all[0].x - me.x, p.all[0].y - me.y) > SMALL + 40 || beasts[p.home.of].on.includes("water")
          ? []
          : about(p.all[0].x, p.all[0].y, p.all[0].foot, CROWD * 2);
    for (const home of homes) {
      if (
        Math.hypot(home.at[0] - me.x, home.at[1] - me.y) > rowOf(home.of).reach ||
        (tried.get(home) ?? -Infinity) > t ||
        flocks.some((f) => f.home.of === home.of && f.home.name === home.name && f.birds.length) ||
        dreys.some((d) => d.home === home) ||
        packs.some((p) => p.home.of === home.of && p.home.name === home.name)
      )
        continue;
      const g = birds[home.of],
        h = rowOf(home.of),
        beast = beasts[home.of],
        range = ranges.get(home.of),
        many = awake(h.hours, hour) ? manyAt(h, home, month, style, Math.random()) : 0,
        ground = grounds.get(home.of);
      tried.set(home, t + (many ? 1.5 : 30));
      if (!many) continue;
      if (g && ground) {
        const f = settle(g, home, many, month, ground, Math.random);
        if (f) flocks.push(f);
      } else if (beast && range) {
        const p = settles({ ...beast, looks: inMonth(beast.looks, month) }, home, many, range, me, Math.random);
        if (p) packs.push(p);
      } else {
        const all = drey(habits, home, many, woods, Math.random);
        if (all.length) dreys.push({ home, all, folk: [] });
      }
      return;
    }
  };
  /** He came here to see them: they stand before him in open view, or he hears when they come out. */
  const view: View = { posts: city.posts, solid: city.solid, height: city.height };
  const greets = (v: Visit, month: number, hour: number, style: string): Visit => {
    const {
        place: { of, at, see, says },
        landed,
      } = v,
      h = beasts[of],
      range = ranges.get(of),
      home = homes
        .filter((o) => o.of === of)
        .sort((a, b) => Math.hypot(a.at[0] - see.x, a.at[1] - see.y) - Math.hypot(b.at[0] - see.x, b.at[1] - see.y))
        .at(0),
      many = home ? manyAt(h, home, month, style, 1) : 0,
      comes = comesAt(h, hour),
      stood = landed === null ? 0 : t - landed;
    if (!home || !range || !many) return { ...v, met: true };
    if (comes !== null) {
      if (stood < TELLS && !v.told) return v;
      if (!v.told) comesOut(says, comes, () => Math.hypot(me.x - at.x, me.y - at.y) < STAYS);
      return { ...v, told: true, landed: t };
    }
    const k = packs.findIndex((p) => p.home.of === of && p.home.name === home.name),
      good = k >= 0 && inView(packs[k], v.place, view);
    if (stood > SEEKS || (k >= 0 && stood > 0 && speed > STROLLS)) return { ...v, met: true };
    if (!good) {
      const p = meets(
        { ...h, looks: inMonth(h.looks, month) },
        home,
        v.place,
        many,
        range,
        view,
        city.people?.().filter((q) => Math.hypot(q.x - see.x, q.y - see.y) < SMALL) ?? [],
        t,
        Math.random,
      );
      if (p) packs.splice(k < 0 ? packs.length : k, k < 0 ? 0 : 1, p);
    }
    return { ...v, met: good && stood > GREETS };
  };
  /** Whether a flock crosses the sky in this month and at this hour, and where it goes: north in spring, south in autumn. */
  const flies = (dt: number, month: number, hour: number, style: string): void => {
    if (!geese.skein) return;
    const { months, hours, every, many, high, speed: pace, aside, from, back, side } = geese.skein;
    if (!skein) {
      if (t < due) return;
      due = t + between(every, Math.random);
      if (!months.includes(month) || !awake(hours, hour) || !pick<number>(geese.cities, style)) return;
      const heads = ((month < 6 ? 1 : -1) * Math.PI) / 2 + (Math.random() - 0.5) * 0.9,
        off = (Math.random() - 0.5) * 2 * aside,
        pose = poseOf("goose", "fly");
      skein = {
        from: [
          me.x - Math.cos(heads) * from - Math.sin(heads) * off,
          me.y - Math.sin(heads) * from + Math.cos(heads) * off,
        ],
        way: heads,
        at: t,
        high: (city.height(me.x, me.y) ?? 0) + between(high, Math.random),
        long: (from * 2.3) / pace,
        calls: 0,
        birds: Array.from({ length: Math.round(between(many, Math.random)) }, () => ({
          kind: "goose",
          coat: "goose",
          x: 0,
          y: 0,
          z: 0,
          face: heads,
          size: 1,
          tint: 1,
          phase: 0,
          stride: 0,
          flap: Math.random() * TAU,
          beat: 0.6,
          roll: 0,
          aloft: true,
          ...pose,
          yaw: 0,
          sit: 0,
          open: 1,
        })),
      };
    }
    const {
        birds: all,
        from: [ax, ay],
        way: heads,
        at,
        high: up,
        long,
      } = skein,
      s = (t - at) * pace,
      c = Math.cos(heads),
      q = Math.sin(heads);
    if (t - at > long) {
      skein = null;
      return;
    }
    all.forEach((b, k) => {
      const p = slot(k, { back, side }),
        along = s - p.back + Math.sin(t * 0.4 + k * 1.7) * 0.35,
        off = p.side + Math.sin(t * 0.3 + k) * 0.25;
      b.x = ax + c * along - q * off;
      b.y = ay + q * along + c * off;
      b.z = up + Math.sin(t * 0.5 + k * 0.6) * 0.4;
      b.flap += dt * TAU * FLAPS;
      draws.put(b);
    });
    const [lead] = all,
      heard = way(lead.x, lead.y, lead.z - (city.height(me.x, me.y) ?? 0) - me.lift);
    if (t > skein.calls && heard.far < OVER) {
      skein.calls = t + 5 + Math.random() * 5;
      say("geese", heard, { much: 1.2, rate: 0.96 });
    }
  };
  return {
    step: (dt: number): void => {
      t += dt;
      const { month, hour, style } = world.get(),
        now = `${month} ${style}`,
        went = Math.hypot(me.x - was.x, me.y - was.y) / Math.max(dt, 0.004);
      if (went < JUMP) {
        const k = Math.min(1, dt * 6),
          d = Math.max(dt, 0.004);
        speed += (went - speed) * k;
        speeds = {
          x: speeds.x + ((me.x - was.x) / d - speeds.x) * k,
          y: speeds.y + ((me.y - was.y) / d - speeds.y) * k,
        };
      }
      was = { x: me.x, y: me.y };
      const carried = (city.trips?.() ?? false) || went >= JUMP,
        landed = visit?.landed ?? null;
      visit = visiting(visit, me, carried, t);
      if (visit && landed === null && visit.landed !== null) {
        speed = 0;
        speeds = { x: 0, y: 0 };
      }
      if (shoves.left > 0) {
        const k = Math.min(dt, shoves.left) / STAGGERS;
        shoves.left -= dt;
        city.his?.push(shoves.x * k, shoves.y * k);
      }
      if (now !== season) {
        season = now;
        flocks.length = 0;
        dreys.length = 0;
        packs.length = 0;
        tried.clear();
        skein = null;
      }
      if (visit && !visit.met && (visit.nears || visit.landed !== null) && t > saw + LOOKS) {
        saw = t;
        visit = greets(visit, month, hour, style);
      }
      if (t > looked + LOOKS) {
        looked = t;
        wakes(month, hour, style);
      }
      const him: Him = {
          x: me.x,
          y: me.y,
          far: 0,
          speed,
          vx: speeds.x,
          vy: speeds.y,
          rides: mountOf(city.riding(), table.rides),
          lift: me.lift,
          calm: me.indoors !== null || byGrave(me, HUSH),
          lies: city.his?.lies?.() ?? false,
        },
        /** Whoever is carried past by the map frightens nobody. */ passing: Him = carried
          ? { ...him, speed: 0, rides: false, lift: Infinity }
          : him,
        night = uni.uNight.value > DARK;
      draws.from(camera);
      for (const f of flocks) {
        const g = birds[f.home.of],
          ground = grounds.get(f.home.of),
          [{ x, y }] = f.birds,
          tell = tells.get(f.home.of);
        if (!ground || !tell) continue;
        const stays = awake(g.hours, hour);
        steps(
          g,
          f,
          dt,
          t,
          him,
          night,
          stays ? ground : { ...ground, fits: nowhere },
          Math.random,
          tell,
          !stays ? 0 : bangs.length ? loudAt(x, y, g.shy) : Infinity,
          bangs.some((b) => b.his),
        );
        for (const b of f.birds) draws.put(b);
      }
      const up = awake(habits.hours, hour);
      for (const { all, folk } of dreys)
        for (let k = all.length - 1; k >= 0; k -= 1) {
          const s = all[k],
            small = Math.hypot(s.x - me.x, s.y - me.y) > SMALL;
          if (!up && (small || s.does === "tree")) {
            all.splice(k, 1);
            continue;
          }
          if (small) continue;
          scurry(
            habits,
            s,
            dt,
            t,
            him,
            folk,
            woods,
            Math.random,
            !up ? 0 : bangs.length ? loudAt(s.x, s.y, habits.shy) : Infinity,
          );
          draws.put(s);
        }
      for (const p of packs) {
        const h = beasts[p.home.of],
          range = ranges.get(p.home.of),
          stays = awake(h.hours, hour),
          first = p.all.at(0);
        if (!range || !first) continue; // at the end of their hours all of them have gone
        const { x, y } = first;
        if (!stays)
          p.all = p.all.filter((s) => {
            const dx = s.x - me.x,
              dy = s.y - me.y;
            return Math.hypot(dx, dy) < LEAVES && dx * Math.cos(me.look) + dy * Math.sin(me.look) > 0;
          });
        if (Math.hypot(x - me.x, y - me.y) < h.reach * FORGETS)
          prowls(
            h,
            p,
            dt,
            t,
            passing,
            range,
            Math.random,
            rustles,
            !stays ? 0 : bangs.length ? loudAt(x, y, h.shy) : Infinity,
          );
        for (const s of p.all) if (s.deep < SUNK) draws.put(s);
      }
      bangs.length = 0;
      flies(dt, month, hour, style);
      draws.show();
    },
    /** Those that cross a road now, for the traffic to wait. */
    crossing: (): readonly Point[] =>
      flocks.some((f) => f.line?.road)
        ? flocks.flatMap((f) => (f.line?.road ? f.birds.map(({ x, y, z }) => ({ x, y, z })) : []))
        : none,
    /** For the checks. */
    flocks,
    dreys,
    packs,
    costs: draws.costs,
    passes: (): void => {
      due = 0;
    },
  };
};
