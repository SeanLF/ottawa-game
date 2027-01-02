import type * as THREE from "three";
import { past } from "../../base/core/old-city-check.ts";
import { CELL, me } from "../../base/core/runtime-globals.ts";
import type { crashes } from "../../life/crashes/index.ts";
import type { Folk } from "../../life/people/person.ts";
import { dry } from "../../life/people/walking-ground.ts";
import type { Transit } from "../../life/public-transport/index.ts";
import type { Traffic } from "../../life/traffic/traffic.ts";
import type { buildings } from "../../place/buildings/interiors/hall-streaming.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import * as justice from "../../place/buildings/interiors/justice.ts";
import { overAt } from "../../place/buildings/passages/index.ts";
import { below } from "../../place/buildings/passages/passage-openings.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import type { Block } from "../../place/ground/city-blocks/block.ts";
import type { terrain } from "../../place/ground/city-blocks/terrain.ts";
import { shutAt } from "../../place/ground/roads/road-closures.ts";
import { walks } from "../../place/ground/roads/road-network.ts";
import type { Named } from "../../place/ground/roads/street-names.ts";
import { roofAt } from "../../place/ground/underground/index.ts";
import type { winter } from "../../place/nature/winter/winter.ts";
import type { yards } from "../../place/nature/yards/index.ts";
import { crouched } from "../player/crouch.ts";
import type { player } from "../player/player.ts";
import { away } from "../player/trip.ts";
import { passes } from "../player/wall-clearance.ts";
import { stands } from "../police/nearby-props.ts";
import type { paving } from "../rides/surface-sampling.ts";
import type { Stage, View } from "./index.ts";

type Walker = ReturnType<typeof player>;
type Knocks = ReturnType<typeof crashes>;
type Land = ReturnType<typeof terrain>;

export const staging = ({
  land,
  floor,
  soil,
  blocks,
  walker,
  frost,
  scene,
  camera,
  gpu,
  gardens,
  crowd,
  wheels,
  buses,
  stuff,
  vehicles,
  mall,
  halls,
  indoor,
  inDoors,
  ways,
  knocks,
  hit,
  ray,
  seize,
  leave,
  open,
  townAt,
}: {
  land: Land;
  floor: Parameters<typeof dry>[0] & { height: (x: number, y: number) => number | null };
  soil: ReturnType<typeof paving>;
  blocks: ReadonlyMap<string, Block>;
  walker: Walker;
  frost: ReturnType<typeof winter>;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  gpu: { drawn: () => boolean; arrives: () => void };
  gardens: { readonly now: Pick<Awaited<ReturnType<typeof yards>>, "car"> | null };
  crowd: { readonly now: Folk | null };
  wheels: { readonly now: Traffic | null };
  buses: { readonly now: Transit | null };
  stuff: { readonly now: { list: ReturnType<Parameters<typeof stands>[0]> } | null };
  vehicles: NonNullable<Stage["vehicles"]>;
  mall: () => Inside | null;
  halls: () => Inside | null;
  indoor: () => ReturnType<typeof buildings> | null;
  inDoors: () => boolean;
  ways: () => Named[];
  knocks: () => Knocks;
  hit: View["hit"];
  ray: View["ray"];
  seize: View["seize"];
  leave: (x: number, y: number, cut?: boolean) => void;
  open: () => boolean;
  townAt: (x: number, y: number) => boolean;
}): Stage => {
  const wall = (x: number, y: number): boolean => land.roof(x, y) > me.lift || !dry(floor, x, y);
  let paths: number[][] = [];
  void walks().then(
    (all) => {
      paths = all;
    },
    () => {},
  );
  return {
    yard: (x, y, far) => gardens.now?.car(x, y, far) ?? null,
    under: (x, y) => soil.under(x, y),
    mall: halls,
    house: () => walker.indoors(),
    howLow: () => crouched().much,
    floorLevel: () => (mall()?.holds() ? (me.indoors ?? null) : null),
    walks: () => paths,
    roads: ways,
    water: (x, y) => land.wet(x, y) !== null,
    highway: (x, y) => shutAt(x, y, floor.height(x, y) ?? 0),
    crowd: () => crowd.now,
    built: (x, y) => land.at(x, y) !== undefined,
    player: () =>
      away(walker.pose().trips, inDoors(), me.lift)
        ? null
        : { x: me.x, y: me.y, still: walker.speed() < 0.2, rides: walker.pose().ride !== null },
    free: (x, y) => !land.solid(x, y) && dry(floor, x, y),
    shops: (x, y) => blocks.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)?.signs ?? [],
    view: {
      scene,
      camera,
      breaks: {
        struck: (from, to, reach) => (inDoors() ? null : knocks().struck(from, to, reach)),
        pane: (at, to, much) => (inDoors() ? null : knocks().pane(at, to, much)),
        warms: () => {
          knocks().warms();
        },
      },
      hit,
      ray,
      seize,
      wall,
      push: (dx, dy) => {
        if (passes(wall, me.x, me.y, me.x + dx, me.y + dy)) {
          me.x += dx;
          me.y += dy;
        }
      },
    },
    street: () => wheels.now,
    vehicles,
    pose: walker.pose,
    turn: walker.turn,
    throws: walker.throws,
    thrownOut: walker.thrownOut,
    pushes: walker.pushed,
    rises: walker.rises,
    machines: frost.small,
    lends: frost.lends,
    above: {
      top: (x, y) => (land.height(x, y) ?? 0) + Math.max(0, land.roof(x, y)),
      covered: () => {
        const { z } = walker.pose(),
          over = [deckAt(me.x, me.y), past() ? null : overAt(me.x, me.y)];
        return inDoors() || roofAt(me.x, me.y, z) !== null || over.some((lid) => below(lid, z, 2));
      },
      buses: () => buses.now?.rides ?? [],
    },
    brings: (x, y, cut) => leave(x, y, cut),
    open,
    loaded: (x, y, hall) => {
      if (hall) return justice.calls.ready(hall) && indoor()?.at()?.ready() === true && gpu.drawn();
      if (me.indoors !== null && me.indoors !== undefined) return indoor()?.at()?.ready() === true;
      return townAt(x, y);
    },
    docks: (to) => {
      walker.binds(to !== null);
      gpu.arrives();
      if (to) {
        Object.assign(me, { x: to.x, y: to.y, lift: 0, indoors: to.level, tilt: 0 });
        walker.stand(to.z);
        walker.turn(to.look);
      }
    },
    rolling: () => [...(wheels.now?.rides ?? []), ...(buses.now?.rides ?? []), ...frost.small()],
    stands: stands(() => stuff.now?.list),
    ground: (x, y) => land.height(x, y) ?? me.lift,
    posts: land.posts,
  };
};
