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
import { between, type Flock, geese, type Ground, type Him, homes, manyAt, type On, settle, slot, steps } from "./flock.ts";
import { poseOf } from "./pose.ts";
import { shapes } from "./loft.ts";

interface City { height: (x: number, y: number) => number | null; wet: (x: number, y: number) => number | null; solid: (x: number, y: number) => boolean; posts: (x: number, y: number, room: number) => { x: number; y: number; r: number }[]; above: (ax: number, ay: number, bx: number, by: number) => number; deck: (x: number, y: number) => number | null; under: (x: number, y: number) => Under["on"]; riding: () => boolean }
interface Point { x: number; y: number; z: number }
interface Skein { birds: Shown[]; from: readonly [number, number]; way: number; at: number; high: number; long: number; calls: number }
const LOOKS = 0.5, SHORE = 1.3, ROOM = 0.45, JUMP = 45, HEARS = 60, OVER = 170, DARK = 0.6, TAU = Math.PI * 2, FLAPS = 3.6, SINKS = shapes.goose.floats - shapes.goose.drop, LOUD: Partial<Record<string, number>> = { shot: geese.shy.shot, blast: geese.shy.shot, crash: geese.shy.crash };

/** The wild animals of the city. He never hurts one: whatever comes at them, they are gone before it. */
export const wild = async (scene: THREE.Group | THREE.Scene, camera: THREE.Camera, city: City) => {
  const draws = await fauna(scene), { say, wants } = recorded(sounds()), flocks: Flock[] = [], bangs: { x: number; y: number; reach: number }[] = [], tried = new Map<string, number>(), none: Point[] = [];
  const shore = (x: number, y: number): boolean => city.wet(x, y) !== null && iceAt(x, y) === null;
  const ground: Ground = {
    fits: (x: number, y: number, on: On): boolean => on === "ice" ? iceAt(x, y) !== null : on === "water" ? shore(x, y) && shore(x + SHORE, y) && shore(x - SHORE, y) && shore(x, y + SHORE) && shore(x, y - SHORE)
      : city.under(x, y) === "bare" && city.wet(x, y) === null && !city.solid(x, y) && city.deck(x, y) === null && city.height(x, y) !== null && !city.posts(x, y, ROOM + 1).some((p) => Math.hypot(p.x - x, p.y - y) < p.r + ROOM),
    height: (x, y, on) => { if (on === "ice") return iceAt(x, y); if (on === "lawn") return city.height(x, y); const z = city.wet(x, y); return z === null ? null : z - SINKS; },
    clear: city.above,
  };
  let t = 0, looked = -1, was = { x: me.x, y: me.y }, speed = 0, season = "", skein: Skein | null = null, due = between(geese.skein.first, Math.random);
  const way = (x: number, y: number, up = 0): { left: number; far: number } => { const dx = x - me.x, dy = y - me.y, flat = Math.hypot(dx, dy); return { left: flat < 1 ? 0 : 0.8 * Math.sin(Math.atan2(dy, dx) - me.look), far: Math.hypot(flat, up) }; };
  const told = (what: "honk" | "up" | "chased", x: number, y: number): void => { if (what === "chased") { happen("chased", "goose", 1); return; } const from = way(x, y); if (from.far < HEARS) say("geese", from, { much: what === "up" ? 0.8 : 0.5, rate: what === "up" ? 1 : 1.08 }); };
  alarm.on(({ kind, x, y }) => { const reach = LOUD[kind]; if (reach) bangs.push({ x, y, reach }); });
  wants("geese");
  const wakes = (month: number, style: string): void => {
    for (let k = flocks.length - 1; k >= 0; k -= 1) { const { birds: [b], gone } = flocks[k]; if (Math.hypot(b.x - me.x, b.y - me.y) > geese.forget || (gone && b.mood !== "fly")) flocks.splice(k, 1); }
    for (const home of homes) {
      if (Math.hypot(home.at[0] - me.x, home.at[1] - me.y) > geese.reach || flocks.some((f) => f.home.name === home.name) || (tried.get(home.name) ?? -Infinity) > t) continue;
      const many = manyAt(geese, home, month, style, Math.random()), f = many ? settle(geese, home, many, month, ground, Math.random) : null;
      tried.set(home.name, t + (many ? 1.5 : 30));
      if (f) flocks.push(f);
      return;
    }
  };
  /** Whether a flock crosses the sky in this month and at this hour, and where it goes: north in spring, south in autumn. */
  const flies = (month: number, hour: number, style: string): void => {
    const { months, hours: [dawn, dusk], every, many, high, speed: pace, aside, from, back, side } = geese.skein;
    if (!skein) {
      if (t < due) return;
      due = t + between(every, Math.random);
      if (!months.includes(month) || hour < dawn || hour > dusk || !(geese.cities as Record<string, number>)[style]) return;
      const heads = (month < 6 ? 1 : -1) * Math.PI / 2 + (Math.random() - 0.5) * 0.9, off = (Math.random() - 0.5) * 2 * aside, { turns, pitch } = poseOf("goose", "fly");
      skein = { from: [me.x - Math.cos(heads) * from - Math.sin(heads) * off, me.y - Math.sin(heads) * from + Math.cos(heads) * off], way: heads, at: t, high: (city.height(me.x, me.y) ?? 0) + between(high, Math.random), long: (from * 2.3) / pace, calls: 0, birds: Array.from({ length: Math.round(between(many, Math.random)) }, () => ({ kind: "goose", x: 0, y: 0, z: 0, face: heads, size: 1, tint: 1, phase: 0, stride: 0, flap: Math.random() * TAU, beat: 0.6, roll: 0, aloft: true, turns, pitch, yaw: 0, sit: 0, open: 1 })) };
    }
    const s = (t - skein.at) * pace, c = Math.cos(skein.way), q = Math.sin(skein.way);
    if (t - skein.at > skein.long) { skein = null; return; }
    skein.birds.forEach((b, k) => { const p = slot(k, { back, side }), drift = Math.sin(t * 0.4 + k * 1.7) * 0.35, a = s - p.back + drift, o = p.side + Math.sin(t * 0.3 + k) * 0.25; b.x = (skein as Skein).from[0] + c * a - q * o; b.y = (skein as Skein).from[1] + q * a + c * o; b.z = (skein as Skein).high + Math.sin(t * 0.5 + k * 0.6) * 0.4; });
    const [lead] = skein.birds, from1 = way(lead.x, lead.y, lead.z - (city.height(me.x, me.y) ?? 0) - me.lift);
    if (t > skein.calls && from1.far < OVER) { skein.calls = t + 5 + Math.random() * 5; say("geese", from1, { much: 1.2, rate: 0.96 }); }
  };
  return {
    step: (dt: number): void => {
      t += dt;
      const { month, hour, style } = world.get(), now = `${month} ${style}`, went = Math.hypot(me.x - was.x, me.y - was.y) / Math.max(dt, 0.004);
      was = { x: me.x, y: me.y };
      if (went < JUMP) speed += (went - speed) * Math.min(1, dt * 6);
      if (now !== season) { season = now; flocks.length = 0; tried.clear(); skein = null; }
      if (t > looked + LOOKS) { looked = t; wakes(month, style); }
      const him: Him = { x: me.x, y: me.y, far: 0, speed, rides: city.riding(), lift: me.lift }, night = uni.uNight.value > DARK;
      draws.from(camera);
      for (const f of flocks) {
        const { x, y } = f.birds[0], loud = bangs.reduce((a, b) => Math.min(a, Math.hypot(b.x - x, b.y - y) * geese.shy.shot / b.reach), Infinity);
        steps(geese, f, dt, t, him, night, ground, Math.random, told, loud);
        for (const b of f.birds) draws.put(b);
      }
      bangs.length = 0;
      flies(month, hour, style);
      if (skein) for (const b of (skein as Skein).birds) { b.flap += dt * TAU * FLAPS; draws.put(b); }
      draws.show();
    },
    /** Those that cross a road now, for the traffic to wait. */
    crossing: (): readonly Point[] => (flocks.some((f) => f.line?.road) ? flocks.flatMap((f) => (f.line?.road ? f.birds.map(({ x, y, z }) => ({ x, y, z })) : [])) : none),
    /** For the checks. */
    flocks, costs: draws.costs, passes: (): void => { due = 0; },
  };
};
