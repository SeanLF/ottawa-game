import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { standsFor } from "../../base/replay/stand-in.ts";
import type { staged as streets } from "../../life/traffic/replay-stage.ts";
import type { Small } from "../../life/traffic/rounds.ts";
import type { BoatOffer } from "../../place/nature/water/boaters.ts";
import type { taking } from "./index.ts";
import type { StandIn } from "./replay-crowd.ts";

type Site = Parameters<typeof taking>[0];
type Buses = NonNullable<Parameters<typeof taking>[1]>;
type Boats = NonNullable<Parameters<typeof taking>[2]>;

type Machine = Pick<
  Small,
  "fleet" | "slot" | "x" | "y" | "z" | "face" | "dx" | "dy" | "front" | "rear" | "wide" | "his"
>;
export interface Wants {
  machines: Machine[];
  buses: ReturnType<Buses> extends Iterable<infer B> ? B[] : never;
  boats: (Omit<BoatOffer, "take"> & { take: () => unknown })[];
  stands: ReturnType<Site["stands"]>;
}

export const nothing = (): Wants => ({ machines: [], buses: [], boats: [], stands: [] });
interface Body {
  z: number;
  face: number;
  speed: number;
  drift: number;
  stands: boolean;
  sits: object | null;
  trips: boolean;
  grinds: number;
}
export const upright = (): Body => ({
  z: 0,
  face: 2.36,
  speed: 0,
  drift: 0,
  stands: true,
  sits: null,
  trips: false,
  grinds: 0,
});
interface Parts {
  town: Awaited<ReturnType<typeof streets>>;
  folk: StandIn;
  wants: Wants;
  body: Body;
  log: unknown[];
}
const boatsOf = ({ wants, log }: Parts): Boats =>
  standsFor<Boats>({
    canal: () => ({
      offers: () => wants.boats,
      his: () => null,
      water: () => null,
      openWater: () => true,
      borrow: (model: string) => {
        log.push(["borrows", model]);
        return true;
      },
    }),
    board: () => true,
  });
const movers = ({ log }: Parts) => {
  const tells =
    (what: string) =>
    (...args: unknown[]): void => {
      log.push([what, ...args]);
    };
  return {
    throws: (...how: unknown[]) => {
      log.push(["throws", ...how.slice(0, 4)]);
      return true;
    },
    thrownOut: (...how: unknown[]) => {
      log.push(["thrown out", ...how]);
      return true;
    },
    rises: tells("rises"),
    docks: tells("docks"),
    brings: (x: number, y: number) => {
      log.push(["brings", x, y]);
      Object.assign(me, { x, y });
    },
  };
};
export const siteOf = (parts: Parts) => {
  const { town, folk, wants, body } = parts,
    ride = (): string | null => (world.get().ride === "walk" ? null : world.get().ride),
    pose = () => ({
      ...body,
      x: me.x,
      y: me.y,
      ahead: body.speed,
      goes: { x: Math.cos(body.face) * body.speed, y: Math.sin(body.face) * body.speed },
      ride: ride(),
    });
  const site = standsFor<Site>({
    crowd: () => folk.crowd,
    street: () => town.t,
    free: () => true,
    ground: () => 0,
    water: () => false,
    under: () => "road",
    built: () => false,
    highway: () => false,
    posts: () => [],
    player: () => ({ x: me.x, y: me.y, still: !body.speed, rides: ride() !== null }),
    view: {
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      hit: () => null,
      ray: () => null,
      seize: () => {},
      wall: () => false,
      push: () => {},
    },
    pose,
    turn: (face: number) => {
      body.face = face;
    },
    rolling: () => town.t.rides,
    ...movers(parts),
    machines: () => wants.machines,
    stands: () => wants.stands,
    above: { top: () => 0, covered: () => false, buses: () => [] },
    open: () => true,
    loaded: () => true,
    house: () => null,
    yard: () => null,
  });
  return { site, boats: boatsOf(parts), ride };
};
