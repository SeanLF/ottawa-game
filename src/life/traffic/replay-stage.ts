import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { world as town } from "../../base/core/world-settings.ts";
import { heard } from "./replay-page.ts";
import type { Ride } from "./ride.ts";
import { type Traffic, traffic } from "./traffic.ts";

export type Spot = { x: number; y: number };
type World = Parameters<typeof traffic>[1];
interface Round extends Spot {
  r: number;
}
interface Ground {
  walkers: { x: number; y: number; z: number; kind?: number }[];
  loose: (Round & { z: number; stuck: boolean })[];
  buses: ReturnType<NonNullable<World["buses"]>>;
  his: ReturnType<NonNullable<World["his"]>>;
  walls: Spot[];
  deck: Spot | null;
  posts: Round[];
  events: unknown[];
}
interface Held {
  chased?: Ride;
  mine: Ride | null;
  sent: Ride | null;
  taken: ReturnType<Traffic["take"]>;
  wagon?: Ride;
  spare: ReturnType<Traffic["park"]>;
  lifted: ReturnType<Traffic["lifts"]>;
  rammed?: Ride;
  sunk?: Ride;
}
const solidOf =
  (ground: Ground): World["solid"] =>
  (x, y) =>
    ground.walls.some((w) => Math.hypot(w.x - x, w.y - y) < 2);
const deckOf =
  (ground: Ground): World["deck"] =>
  (x, y) => {
    const { deck } = ground,
      far = deck ? Math.hypot(deck.x - x, deck.y - y) : Infinity;
    return far < 400 ? 6 * (1 - far / 400) : null;
  };
const worldOf = (ground: Ground): World => ({
  solid: solidOf(ground),
  posts: (x, y, room) => ground.posts.filter((p) => Math.hypot(p.x - x, p.y - y) < room + p.r),
  height: () => 0,
  deck: deckOf(ground),
  people: () => ground.walkers,
  buses: () => ground.buses,
  his: () => ground.his,
  loose: () => ground.loose,
  drives: (r) => (r.own % 2 ? `driver ${r.own % 7}` : null),
  alight: (...to) => ground.events.push(["alight", ...to]),
  swept: (_, ...to) => ground.events.push(["swept", ...to]),
});

export const staged = async () => {
  await Promise.all([
    import("../../place/street/props/prop-rows.json"),
    import("../../place/street/props/feet-1.json"),
    import("../../place/street/props/prop-rows.ts"),
  ]);
  const ground: Ground = {
      walkers: [],
      loose: [],
      buses: [],
      his: null,
      walls: [],
      deck: null,
      posts: [],
      events: [],
    },
    held: Held = { mine: null, sent: null, taken: null, spare: null, lifted: null },
    t = await traffic(new THREE.Scene(), worldOf(ground));
  const near = (pick: (r: Ride) => boolean, from: Spot = me): Ride[] =>
    t.rides
      .filter(pick)
      .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  return {
    t,
    ground,
    held,
    near,
    spot: { x: 0, y: 0 } as Spot,
    note: (what: string, value: unknown): void => {
      ground.events.push([what, value]);
    },
    flush: (): unknown => {
      const out = [ground.events.splice(0), heard.splice(0)];
      return out;
    },
    game: (chaos: boolean): void => town.set({ game: chaos ? "zombies" : "none" }),
  };
};
export type Stage = Awaited<ReturnType<typeof staged>>;
export const car = (r: Ride): boolean => r.fleet === "cars" && !r.call && !r.free && !r.left && !r.team;
export const moving = (r: Ride): boolean => car(r) && r.v > 2;
export const ahead = (r: Ride, by: number, aside = 0) => ({
  x: r.x + r.dx * by - r.dy * aside,
  y: r.y + r.dy * by + r.dx * aside,
  z: r.z,
});
export const brief = (r: Ride | null | undefined): unknown => r && [r.model, r.own, r.x, r.y, r.s];
