import * as THREE from "three";
import { drain, me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { settle, time } from "../../base/replay/fixed-page.ts";
import { ring } from "../../base/replay/timers.ts";
import type { Sign } from "../../place/buildings/building-models/shop-signs.ts";
import { dated, days, lure, nooks } from "../../place/street/daily-schedule/index.ts";
import { witness } from "../../place/street/street-life/witness.ts";
import { today } from "../events/crowd-days/crowd-areas.ts";
import { heard } from "../traffic/replay-page.ts";
import { aftermath } from "./aftermath.ts";
import { folk } from "./crowd.ts";
import type { Dog, Order, Person, PetOrder } from "./person.ts";
import { drawn, season } from "./replay-company.ts";
import { signsBy } from "./replay-streets.ts";

export interface Opening {
  at?: { x: number; y: number };
  month?: number;
  date?: number;
  hour?: number;
  style?: "today" | "old" | "nordic" | "solarpunk";
  weather?: "usual" | "rain" | "snow" | "storm";
  dream?: number;
  indoors?: boolean;
  event?: boolean;
}
type Rush = ReturnType<NonNullable<Parameters<typeof folk>[1]["rush"]>>;
interface Ground {
  walls: { x: number; y: number; r: number }[];
  posts: { x: number; y: number; r: number; moving?: boolean; slides?: boolean }[];
  pond: { x: number; y: number; r: number } | null;
  rails: { x: number; y: number; r: number } | null;
  closed: { x: number; y: number; r: number } | null;
  rush: Rush;
  signs: Sign[];
}
const DT = 0.1;
const inside = (spot: { x: number; y: number; r: number } | null, x: number, y: number): boolean =>
  spot !== null && Math.hypot(x - spot.x, y - spot.y) < spot.r;
const halls = (): number[][] => {
  const rows: number[][] = [];
  for (let k = 0; k < 5; k += 1) {
    rows.push([0, k * 2, k * 2 + 1, 12, -60, k * 7 - 14, 60, k * 7 - 14]);
    rows.push([1, k * 2 + 1, k * 2 + 2, 9, 60, k * 7 - 14, -60, k * 7 - 7]);
  }
  return rows;
};

export const staged = async (opening: Opening) => {
  const { at = { x: -152, y: 333 }, month = 6, hour = 12, style = "today", weather = "usual" } = opening;
  Object.assign(me, { x: at.x, y: at.y, look: 2.36, lift: 0, dream: opening.dream ?? 0, indoors: null });
  world.set({ ride: "walk", style, month, hour, weather, game: "none", crime: true });
  uni.uT.value = 100;
  season.coats = month < 4 || month > 10;
  dated(month, opening.date ?? 16);
  Object.assign(today, { month, day: opening.date ?? 16, out: opening.event ?? false });
  await days();
  const ground: Ground = {
      walls: [],
      posts: [],
      pond: null,
      rails: null,
      closed: null,
      rush: null,
      signs: signsBy(at),
    },
    tiles = () => [{ signs: ground.signs }],
    surface = {
      height: () => 0,
      deck: () => null,
      at: (x: number, y: number) => (inside(ground.pond, x, y) ? { wet: () => 0 } : {}),
      solid: (x: number, y: number) => ground.walls.some((w) => inside(w, x, y)),
      track: (x: number, y: number) => inside(ground.rails, x, y),
      shut: (x: number, y: number) => inside(ground.closed, x, y),
      posts: () => ground.posts,
      rush: () => ground.rush,
      variety: () => true,
      lure: lure(tiles, () => (season.coats ? 0.8 : 0)),
      nooks: nooks(tiles),
    },
    crowd = await folk(new THREE.Scene(), surface, opening.indoors ? halls() : undefined, opening.indoors ? 3 : 1);
  const orders = new Map<Person, Order>(),
    pets = new Map<Dog, PetOrder>(),
    stops = new Map<Person, Order>(),
    log: unknown[] = [],
    note = (what: string, value: unknown): void => {
      log.push([what, value]);
    };
  aftermath.begin({
    crowd: () => crowd,
    serves: () => false,
    push: (dx, dy) => note("pushes", [dx, dy]),
    covers: () => ground.posts,
    up: (p) => note("up", p.own),
    high: () => 0,
    falls: (p) => p.own % 2 === 0,
    wakes: (p) => (p.own % 3 ? null : uni.uT.value),
  });
  witness.begin({ crowd: () => crowd, solid: surface.solid, serves: () => false });
  crowd.minds({
    least: 0,
    begin: () => {},
    of: (p) => stops.get(p) ?? null,
    placed: () => note("placed", crowd.people.length),
  });
  const loads = (): Promise<void> => settle(() => drain(64, 1e12));
  await loads();
  const run = async (): Promise<void> => {
    time.ms += DT * 1000;
    uni.uT.value += DT;
    ring();
    witness.step();
    crowd.step(DT);
    await new Promise((go) => {
      setImmediate(go);
    });
  };
  return { crowd, ground, orders, pets, stops, log, note, run, loads, drawn, heard };
};
export type Stage = Awaited<ReturnType<typeof staged>>;
