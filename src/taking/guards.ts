import { see } from "../chrome/view";
import { input } from "../core/controls";
import { me, uni } from "../core/core";
import { answers } from "../emotes/answers";
import type { Folk, Order, Person } from "../people/folk";
import { past } from "../core/past";
import { crouched } from "../player/crouch.ts";
import { WORN } from "../people/clothes";
import type { Parked } from "../traffic/traffic";
import { world } from "../core/world";
import type { Site } from ".";
import { witnessed } from "./leaves.ts";
import { dressed } from "./livery.ts";
import { remarks } from "../you/notices.ts";
import { BERTHS, type Berth } from "../stations/stations.ts";
import { inView } from "./left.ts";
import { beat, manned, type Post, POSTS, table } from "./posts.ts";
import { rides } from "./taking.ts";

const carOf = (post: Post | Berth) => ("car" in post ? post.car : table.cars[post.dress]),
  ALL: readonly (Post | Berth)[] = [...POSTS, ...BERTHS];
type Stolen = "ride" | "ambulance" | "firetruck";
interface Guard {
  post: Post;
  p: Person;
  away: boolean;
}
const LOOKS = 0.5,
  LEFT = 1.3,
  NEAR = 12,
  YARD = 60,
  { numbers, dress } = table,
  hex = (c = "#17181a"): number => Number.parseInt(c.slice(1), 16);
const off = (a: { x: number; y: number }): number => Math.hypot(a.x - me.x, a.y - me.y);
/** Guards and police cars at the places the list names. Nothing of it is loaded before he comes near one. */
export const guards = (site: Site, fallen: (p: Person) => boolean) => {
  const on = new Map<string, Guard>(),
    by = new Map<Person, Guard>(),
    cars = new Map<string, Parked>(),
    gone = new Set<string>(),
    ids = new Map<string, string[]>(),
    asked = new Set<string>();
  let looked = -99,
    shown = false,
    crowd: Folk | null = null;
  const clothe = (of: Folk, name: string): void => {
    if (asked.has(name)) return;
    asked.add(name);
    const { bodies, suit, cut = "parka", coat, boots, legs = 0, gloves } = dress[name];
    Promise.all(
      bodies.map((b) =>
        of.hire(
          b,
          suit,
          coat
            ? {
                cut,
                wear: [
                  hex(coat),
                  hex(coat),
                  hex(boots),
                  WORN.hat + WORN.boots + (gloves ? WORN.gloves : 0) + 16 * legs,
                ],
              }
            : undefined,
        ),
      ),
    ).then(
      (all) => {
        ids.set(name, all);
      },
      (e) => {
        asked.delete(name);
        console.warn("no guards", name, String(e));
      },
    );
  };
  const sentry = (p: Person): boolean => {
    const g = by.get(p);
    return g !== undefined && !!dress[g.post.dress]?.sentry;
  };
  const drop = (key: string): void => {
    const g = on.get(key);
    if (g) by.delete(g.p);
    on.delete(key);
  };
  const look = (now: Folk, did: (what: Stolen, sure: boolean, ride: string) => void): void => {
    const { month, hour } = world.get(),
      at = { month, hour, dream: me.dream > 0 },
      street = site.street(),
      there = new Set(now.people);
    for (const post of ALL) {
      const { key, kind, x, y, face, n } = post,
        far = off(post),
        up = !past() && manned(post, at),
        one = cars.get(key),
        g = on.get(key);
      if (far > numbers.room * LEFT) gone.delete(key);
      if (one && street && !street.parked.includes(one)) {
        cars.delete(key);
        gone.add(key);
        if (off(one) < NEAR) {
          const { model, says } = carOf(post);
          did(rides.takes[model].deed ?? "ride", true, says);
        }
      } else if (one && street && (!up || far > numbers.room * LEFT)) {
        street.unpark(one);
        cars.delete(key);
      }
      if (g && !there.has(g.p)) {
        drop(key);
        if (far < numbers.room) gone.add(key);
      } else if (g && !up) drop(key);
      if (!up || far > numbers.room || gone.has(key) || on.has(key) || cars.has(key) || !site.built(x, y)) continue;
      if (kind === "car") {
        const car = carOf(post),
          made = street?.park({ model: car.model, paint: car.paint, x, y, z: site.ground(x, y), face });
        if (made) {
          dressed(car.paint);
          cars.set(key, made);
        }
        continue;
      }
      clothe(now, post.dress);
      const all = ids.get(post.dress),
        p = all && now.alight(all[n % all.length], { x, y, z: site.ground(x, y), face }, "officer");
      if (!p) continue;
      const made = { post, p, away: true };
      on.set(key, made);
      by.set(p, made);
      if (dress[post.dress].sentry) now.spare.add(p);
    }
  };
  return {
    /** One that stood at this station has driven off to a call, unless he sees it standing there. */
    called: (from: { x: number; y: number }): void => {
      const street = site.street(),
        out = BERTHS.find((b) => {
          const one = cars.get(b.key);
          return one && Math.hypot(b.x - from.x, b.y - from.y) < YARD && !inView(me, one);
        }),
        one = out && cars.get(out.key);
      if (!street || !out || !one) return;
      street.unpark(one);
      cars.delete(out.key);
      gone.add(out.key);
    },
    step: (did: (what: Stolen | "weapon", sure: boolean, ride?: string) => void): void => {
      const now = site.crowd(),
        t = uni.uT.value;
      if (now !== crowd) {
        crowd = now;
        on.clear();
        by.clear();
        ids.clear();
        asked.clear();
      }
      if (!crowd) return;
      if (t - looked > LOOKS) {
        looked = t;
        look(crowd, did);
      }
      const drawn = input.layers.includes("armed") && see("hand") !== "fingergun";
      if (!drawn) shown = false;
      else if (!shown && watched().seen) {
        shown = true;
        did("weapon", true);
      }
    },
    order: (p: Person): Order | null => {
      const g = by.get(p);
      if (!g) return null;
      const { step, away } = beat(p, g.post, g.away, numbers);
      g.away = away;
      const says = sentry(p)
        ? null
        : (answers.of(p, { child: false, spared: false, officer: true }) ??
          remarks.of(p, { child: false, spared: false, officer: true }));
      if (says) return { ...says, keep: true };
      return { act: step.act, ...(step.pace && { pace: step.pace }), ...(step.to && { to: step.to }), keep: true };
    },
    /** Whether one of them sees him, and how many leaves more that costs. */
    watched,
    /** Those who come after him; the sentries at the Tomb never leave it. */
    serves: (p: Person): boolean => by.has(p) && !sentry(p),
    sentry,
  };
  function watched(): { seen: boolean; more: number } {
    let seen = false,
      more = 0;
    for (const { p, post } of on.values())
      if (
        !sentry(p) &&
        !fallen(p) &&
        witnessed([p], me, { far: numbers.eyes * crouched().seen, close: numbers.close * crouched().seen })
      ) {
        seen = true;
        more = Math.max(more, post.more);
      }
    return { seen, more };
  }
};
