import { input } from "../controls";
import { me, uni } from "../core";
import type { Folk, Order, Person } from "../folk";
import { WORN } from "../people/clothes";
import { taken } from "../player/taken.ts";
import type { Parked } from "../traffic";
import { world } from "../world";
import type { Site } from ".";
import { witnessed } from "./leaves.ts";
import type { livery } from "./livery.ts";
import { beat, manned, type Post, POSTS, table } from "./posts.ts";

interface Guard { post: Post; p: Person; away: boolean }
const LOOKS = 0.5, LEFT = 1.3, NEAR = 12, { numbers, dress, car } = table, hex = (c = "#17181a"): number => Number.parseInt(c.slice(1), 16);
const off = (a: { x: number; y: number }): number => Math.hypot(a.x - me.x, a.y - me.y);
/** Guards and police cars at the places the list names. Nothing of it is loaded before he comes near one. */
export const guards = (site: Site, fallen: (p: Person) => boolean) => {
  const on = new Map<string, Guard>(), by = new Map<Person, Guard>(), cars = new Map<string, Parked>(), gone = new Set<string>(), ids = new Map<string, string[]>(), asked = new Set<string>();
  let looked = -99, shown = false, crowd: Folk | null = null, stripes: ReturnType<typeof livery> | null = null;
  const clothe = (of: Folk, name: string): void => {
    if (asked.has(name)) return;
    asked.add(name);
    const { bodies, suit, cut = "parka", coat, boots, legs = 0, gloves } = dress[name];
    Promise.all(bodies.map((b) => of.hire(b, suit, coat ? { cut, wear: [hex(coat), hex(coat), hex(boots), WORN.hat + WORN.boots + (gloves ? WORN.gloves : 0) + 16 * legs] } : undefined))).then((all) => { ids.set(name, all); }, (e) => { asked.delete(name); console.warn("no guards", name, String(e)); });
  };
  const sentry = (p: Person): boolean => { const g = by.get(p); return g !== undefined && !!dress[g.post.dress]?.sentry; };
  const drop = (key: string): void => { const g = on.get(key); if (g) by.delete(g.p); on.delete(key); };
  const look = (now: Folk, did: (what: "ride", sure: boolean, ride: string) => void): void => {
    const { month, hour } = world.get(), at = { month, hour, dream: me.dream > 0 }, street = site.street(), there = new Set(now.people);
    for (const post of POSTS) {
      const { key, kind, x, y, face, n } = post, far = off(post), up = manned(post, at), one = cars.get(key), g = on.get(key);
      if (far > numbers.room * LEFT) gone.delete(key);
      if (one && street && !street.parked.includes(one)) { cars.delete(key); gone.add(key); if (off(one) < NEAR) did("ride", true, car.says); }
      else if (one && street && (!up || far > numbers.room * LEFT)) { street.unpark(one); cars.delete(key); }
      if (g && !there.has(g.p)) { drop(key); if (far < numbers.room) gone.add(key); } else if (g && !up) drop(key);
      if (!up || far > numbers.room || gone.has(key) || on.has(key) || cars.has(key)) continue;
      if (kind === "car") { const made = street?.park({ model: car.model, paint: car.paint, x, y, z: site.ground(x, y), face }); if (made) cars.set(key, made); continue; }
      clothe(now, post.dress);
      const all = ids.get(post.dress), p = all && now.alight(all[n % all.length], { x, y, z: site.ground(x, y), face }, "officer");
      if (!p) continue;
      const made = { post, p, away: true };
      on.set(key, made);
      by.set(p, made);
      if (dress[post.dress].sentry) now.spare.add(p);
    }
  };
  /** Every police car wears its stripe, also the one he took. */
  const paint = (): void => {
    const own = taken.now?.paint === car.paint ? [site.pose()] : [], all = [...(site.street()?.parked ?? []).filter((c) => c.paint === car.paint && off(c) < 200), ...own];
    if (all.length && !stripes && site.view) { stripes = import("./livery.ts").then((m) => m.livery(site.view!.scene, car.model)); stripes.catch((e) => { console.warn("no stripes", String(e)); }); }
    stripes?.then((put) => { put(all); }, () => {});
  };
  return {
    step: (did: (what: "ride" | "weapon", sure: boolean, ride?: string) => void): void => {
      const now = site.crowd(), t = uni.uT.value;
      if (now !== crowd) { crowd = now; on.clear(); by.clear(); ids.clear(); asked.clear(); }
      if (!crowd) return;
      if (t - looked > LOOKS) { looked = t; look(crowd, did); }
      paint();
      const drawn = input.layers.includes("armed");
      if (!drawn) shown = false; else if (!shown && watched().seen) { shown = true; did("weapon", true); }
    },
    order: (p: Person): Order | null => {
      const g = by.get(p);
      if (!g) return null;
      const { step, away } = beat(p, g.post, g.away, numbers);
      g.away = away;
      return { act: step.act, ...(step.pace && { pace: step.pace }), ...(step.to && { to: step.to }), keep: true };
    },
    /** Whether one of them sees him, and how many leaves more that costs. */
    watched,
    /** Those who come after him; the sentries at the Tomb never leave it. */
    serves: (p: Person): boolean => by.has(p) && !sentry(p),
    sentry,
  };
  function watched(): { seen: boolean; more: number } {
    let seen = false, more = 0;
    for (const { p, post } of on.values()) if (!sentry(p) && !fallen(p) && witnessed([p], me, { far: numbers.eyes, close: numbers.close })) { seen = true; more = Math.max(more, post.more); }
    return { seen, more };
  }
};
