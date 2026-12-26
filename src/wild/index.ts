import type * as THREE from "three";
import { alarm } from "../alarm.ts";
import { me, uni } from "../core";
import { sounds } from "../games/sounds.ts";
import { happen } from "../happens.ts";
import { iceAt } from "../rinks/ice";
import type { Under } from "../sound/steps.ts";
import { recorded } from "../sound/recorded.ts";
import { world } from "../world";
import { fauna, type Shown } from "./draw";
import { between, birds, type Flock, geese, type Ground, type Him, type Home, homes, manyAt, type On, type Passer, settle, slot, steps } from "./flock.ts";
import { drey, habits, scurry, type Squirrel, type Tree, type Woods } from "./squirrel.ts";
import { poseOf } from "./pose.ts";
import { shapes } from "./loft.ts";

interface Post extends Tree { skirt?: number }
/** What the animals ask the city. `people` are those of the crowd, who may walk into a flock or be chased by a goose. */
export interface City { height: (x: number, y: number) => number | null; wet: (x: number, y: number) => number | null; solid: (x: number, y: number) => boolean; posts: (x: number, y: number, room: number) => Post[]; above: (ax: number, ay: number, bx: number, by: number) => number; deck: (x: number, y: number) => number | null; under: (x: number, y: number) => Under["on"]; riding: () => boolean; people?: () => readonly (Passer & { z: number })[] }
interface Point { x: number; y: number; z: number }
interface Skein { birds: Shown[]; from: readonly [number, number]; way: number; at: number; high: number; long: number; calls: number }
interface Drey { home: Home; all: Squirrel[]; folk: readonly Passer[] }
const LOOKS = 0.5, FORGETS = 1.4, LEVEL = 2.5, SHORE = 1.3, ROOM = 0.45, TIGHT = 0.25, JUMP = 45, HEARS = 60, OVER = 170, DARK = 0.6, CROWD = 13, SMALL = 90, TAU = Math.PI * 2, FLAPS = 3.6, LOUD: Partial<Record<string, "shot" | "crash">> = { shot: "shot", blast: "shot", crash: "crash" };

/** The wild animals of the city. He never hurts one: whatever comes at them, they are gone before it. */
export const wild = async (scene: THREE.Group | THREE.Scene, camera: THREE.Camera, city: City) => {
  const draws = await fauna(scene), { say, wants } = recorded(sounds()), flocks: Flock[] = [], dreys: Drey[] = [], bangs: { x: number; y: number; kind: "shot" | "crash" }[] = [], tried = new Map<Home, number>(), none: Point[] = [];
  const shore = (x: number, y: number): boolean => city.wet(x, y) !== null && iceAt(x, y) === null, free = (x: number, y: number, room: number): boolean => city.wet(x, y) === null && !city.solid(x, y) && city.deck(x, y) === null && city.height(x, y) !== null && !city.posts(x, y, room + 1).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + room);
  const paved = (x: number, y: number): boolean => { const on = city.under(x, y); return on === "slab" || on === "way"; };
  const grounds = new Map<string, Ground>(Object.entries(birds).map(([of, { looks: [{ kind }], apart, does }]) => {
    const sinks = shapes[kind].floats - shapes[kind].drop, room = Math.min(ROOM, apart);
    return [of, {
      fits: (x: number, y: number, on: On): boolean => !does[on] ? false : on === "ice" ? iceAt(x, y) !== null : on === "water" ? shore(x, y) && shore(x + SHORE, y) && shore(x - SHORE, y) && shore(x, y + SHORE) && shore(x, y - SHORE)
        : (on === "lawn" ? city.under(x, y) === "bare" : paved(x, y)) && free(x, y, room),
      height: (x, y, on) => { if (on === "ice") return iceAt(x, y); if (on !== "water") return city.height(x, y); const z = city.wet(x, y); return z === null ? null : z - sinks; },
      clear: city.above,
    }];
  }));
  const woods: Woods = { fits: (x, y) => city.under(x, y) === "bare" && free(x, y, TIGHT), height: city.height, trees: (x, y, room) => city.posts(x, y, room).filter((p) => p.skirt !== undefined) };
  const nowhere = (): boolean => false;
  let t = 0, looked = -1, was = { x: me.x, y: me.y }, speed = 0, season = "", skein: Skein | null = null, due = between(geese.skein?.first ?? [0, 0], Math.random);
  const way = (x: number, y: number, up = 0): { left: number; far: number } => { const dx = x - me.x, dy = y - me.y, flat = Math.hypot(dx, dy); return { left: flat < 1 ? 0 : 0.8 * Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(flat, up) }; };
  const told = (sound: "geese" | "gull" | null) => (what: "honk" | "up" | "chased", x: number, y: number): void => { if (what === "chased") { happen("chased", "goose", 1); return; } const from = way(x, y); if (sound && from.far < HEARS) say(sound, from, { much: what === "up" ? 0.8 : 0.5, rate: what === "up" ? 1 : 1.08 }); };
  const tells = new Map(Object.entries(birds).map(([of, { sound }]) => [of, told(sound)]));
  alarm.on(({ kind, x, y }) => { const loud = LOUD[kind]; if (loud) bangs.push({ x, y, kind: loud }); });
  wants("geese", "gull");
  const loudAt = (x: number, y: number, { shot, crash }: { shot: number; crash: number }): number => bangs.reduce((a, b) => Math.min(a, Math.hypot(b.x - x, b.y - y) * (b.kind === "shot" ? 1 : shot / crash)), Infinity);
  const out = (hour: number, [from, to]: readonly number[]): boolean => hour >= from && hour < to;
  const wakes = (month: number, hour: number, style: string): void => {
    const lost = (of: string, x: number, y: number): boolean => Math.hypot(x - me.x, y - me.y) > (birds[of] ?? habits).reach * FORGETS;
    for (let k = flocks.length - 1; k >= 0; k -= 1) { const { birds: [b], gone, home } = flocks[k]; if (lost(home.of, b.x, b.y) || (gone && b.mood !== "fly")) flocks.splice(k, 1); }
    for (let k = dreys.length - 1; k >= 0; k -= 1) if (!dreys[k].all.length || lost(dreys[k].home.of, dreys[k].home.at[0], dreys[k].home.at[1])) dreys.splice(k, 1);
    const folk = city.people?.() ?? [], about = (x: number, y: number, z: number, r: number): readonly Passer[] => folk.filter((p) => Math.abs(p.x - x) < r && Math.abs(p.y - y) < r && Math.abs(p.z - z) < LEVEL);
    for (const f of flocks) { const [x, y] = f.home.at; f.folk = f.on === "water" || Math.hypot(x - me.x, y - me.y) > SMALL * 1.5 ? [] : about(x, y, f.birds[0].z, CROWD); }
    for (const d of dreys) d.folk = Math.hypot(d.home.at[0] - me.x, d.home.at[1] - me.y) > SMALL + d.home.r ? [] : about(d.home.at[0], d.home.at[1], d.all[0]?.foot ?? 0, d.home.r + 10);
    for (const home of homes) {
      if (Math.hypot(home.at[0] - me.x, home.at[1] - me.y) > (birds[home.of] ?? habits).reach || (tried.get(home) ?? -Infinity) > t || flocks.some((f) => f.home.of === home.of && f.home.name === home.name && f.birds.length) || dreys.some((d) => d.home === home)) continue;
      const g = birds[home.of], h = g ?? habits, many = out(hour, h.hours) ? manyAt(h, home, month, style, Math.random()) : 0, ground = grounds.get(home.of);
      tried.set(home, t + (many ? 1.5 : 30));
      if (!many) continue;
      if (g && ground) { const f = settle(g, home, many, month, ground, Math.random); if (f) flocks.push(f); } else { const all = drey(habits, home, many, woods, Math.random); if (all.length) dreys.push({ home, all, folk: [] }); }
      return;
    }
  };
  /** Whether a flock crosses the sky in this month and at this hour, and where it goes: north in spring, south in autumn. */
  const flies = (dt: number, month: number, hour: number, style: string): void => {
    if (!geese.skein) return;
    const { months, hours, every, many, high, speed: pace, aside, from, back, side } = geese.skein;
    if (!skein) {
      if (t < due) return;
      due = t + between(every, Math.random);
      if (!months.includes(month) || !out(hour, hours) || !geese.cities[style]) return;
      const heads = (month < 6 ? 1 : -1) * Math.PI / 2 + (Math.random() - 0.5) * 0.9, off = (Math.random() - 0.5) * 2 * aside, pose = poseOf("goose", "fly");
      skein = { from: [me.x - Math.cos(heads) * from - Math.sin(heads) * off, me.y - Math.sin(heads) * from + Math.cos(heads) * off], way: heads, at: t, high: (city.height(me.x, me.y) ?? 0) + between(high, Math.random), long: (from * 2.3) / pace, calls: 0, birds: Array.from({ length: Math.round(between(many, Math.random)) }, () => ({ kind: "goose", coat: "goose", x: 0, y: 0, z: 0, face: heads, size: 1, tint: 1, phase: 0, stride: 0, flap: Math.random() * TAU, beat: 0.6, roll: 0, aloft: true, ...pose, yaw: 0, sit: 0, open: 1 })) };
    }
    const { birds: all, from: [ax, ay], way: heads, at, high: up, long } = skein, s = (t - at) * pace, c = Math.cos(heads), q = Math.sin(heads);
    if (t - at > long) { skein = null; return; }
    all.forEach((b, k) => { const p = slot(k, { back, side }), along = s - p.back + Math.sin(t * 0.4 + k * 1.7) * 0.35, off = p.side + Math.sin(t * 0.3 + k) * 0.25; b.x = ax + c * along - q * off; b.y = ay + q * along + c * off; b.z = up + Math.sin(t * 0.5 + k * 0.6) * 0.4; b.flap += dt * TAU * FLAPS; draws.put(b); });
    const [lead] = all, heard = way(lead.x, lead.y, lead.z - (city.height(me.x, me.y) ?? 0) - me.lift);
    if (t > skein.calls && heard.far < OVER) { skein.calls = t + 5 + Math.random() * 5; say("geese", heard, { much: 1.2, rate: 0.96 }); }
  };
  return {
    step: (dt: number): void => {
      t += dt;
      const { month, hour, style } = world.get(), now = `${month} ${style}`, went = Math.hypot(me.x - was.x, me.y - was.y) / Math.max(dt, 0.004);
      was = { x: me.x, y: me.y };
      if (went < JUMP) speed += (went - speed) * Math.min(1, dt * 6);
      if (now !== season) { season = now; flocks.length = 0; dreys.length = 0; tried.clear(); skein = null; }
      if (t > looked + LOOKS) { looked = t; wakes(month, hour, style); }
      const him: Him = { x: me.x, y: me.y, far: 0, speed, rides: city.riding(), lift: me.lift }, night = uni.uNight.value > DARK;
      draws.from(camera);
      for (const f of flocks) {
        const g = birds[f.home.of], ground = grounds.get(f.home.of), [{ x, y }] = f.birds, tell = tells.get(f.home.of);
        if (!ground || !tell) continue;
        const stays = out(hour, g.hours);
        steps(g, f, dt, t, him, night, stays ? ground : { ...ground, fits: nowhere }, Math.random, tell, !stays ? 0 : bangs.length ? loudAt(x, y, g.shy) : Infinity);
        for (const b of f.birds) draws.put(b);
      }
      const awake = out(hour, habits.hours);
      for (const { all, folk } of dreys) for (let k = all.length - 1; k >= 0; k -= 1) {
        const s = all[k], small = Math.hypot(s.x - me.x, s.y - me.y) > SMALL;
        if (!awake && (small || s.does === "tree")) { all.splice(k, 1); continue; }
        if (small) continue;
        scurry(habits, s, dt, t, him, folk, woods, Math.random, !awake ? 0 : bangs.length ? loudAt(s.x, s.y, habits.shy) : Infinity);
        draws.put(s);
      }
      bangs.length = 0;
      flies(dt, month, hour, style);
      draws.show();
    },
    /** Those that cross a road now, for the traffic to wait. */
    crossing: (): readonly Point[] => (flocks.some((f) => f.line?.road) ? flocks.flatMap((f) => (f.line?.road ? f.birds.map(({ x, y, z }) => ({ x, y, z })) : [])) : none),
    /** For the checks. */
    flocks, dreys, costs: draws.costs, passes: (): void => { due = 0; },
  };
};
