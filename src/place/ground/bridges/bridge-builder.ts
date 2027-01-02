import * as THREE from "three";
import { missing } from "../../../base/core/load-failure.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { gather } from "../../../base/drawing/batch.ts";
import { spare, tablet } from "../../../base/quality/settings.ts";
import { SHARED } from "../city-blocks/block.ts";
import { spirals } from "../stairs/spiral-stairs.ts";
import { bridging, type Deck, deck, goes, layCity, type NamedDeck, younger } from "./bridge-decks.ts";
import { parted } from "./deck-spans.ts";
import { pending, unpack } from "./packed-decks.ts";

const LATER = 500;

interface Building {
  scene: THREE.Scene;
  stands: (held: ReturnType<typeof gather>) => void;
  land: Promise<unknown>;
  wait: (ms: number) => Promise<unknown>;
}

type Barriers = (list: readonly Deck[]) => Float32Array;
export interface DeckWalls {
  count: number;
  today: Float32Array;
  old: Float32Array;
}

export const bridgeIndex = (barriers: Barriers): DeckWalls & { names: NamedDeck[]; barriers: Barriers } => ({
  barriers,
  names: [],
  count: 0,
  today: new Float32Array(),
  old: new Float32Array(),
});

const ready = (building: Building) => building.land.catch(missing("the far side of the city"));

const place = ({ scene, stands }: Building, all: THREE.Group, d: Deck) => {
  const g = all.children[all.children.length - 1],
    held = gather(scene, g, SHARED);
  stands(held);
  if (g.children.length) scene.add(g);
  if (!d.closed && younger(d)) goes(held, g, d.rings[0][0], d.when);
};

const inReach = async (building: Building, left: ReturnType<typeof pending>) => {
  const all = new THREE.Group();
  await ready(building);
  while (left.length) {
    const [near, rest] = parted(left, me.x, me.y, tablet.bridgeReach);
    left = rest;
    for (const item of near) {
      const { deck: d, runs } = unpack(item);
      deck(all, d, { runs });
      place(building, all, d);
    }
    if (near.length) bridging();
    if (left.length) await building.wait(LATER);
  }
};

const together = async (building: Building, decks: Deck[]) => {
  const all = new THREE.Group();
  await ready(building);
  for (const d of decks) {
    deck(all, d, decks);
    place(building, all, d);
  }
  if (decks.length) bridging();
};

export const buildBridges = (index: ReturnType<typeof bridgeIndex>, decks: Deck[], building: Building): void => {
  index.names.push(...layCity(decks));
  index.count = index.names.length;
  index.today = index.barriers(decks);
  index.old = index.barriers(decks.filter((d) => !younger(d)));

  spirals(
    building.scene,
    decks.flatMap((d) => d.spirals ?? []),
  );
  if (spare) void inReach(building, pending(decks));
  else void together(building, decks);
};
