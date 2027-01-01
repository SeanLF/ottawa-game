import * as THREE from "three";
import { SHARED } from "../city/block";
import { me } from "../core/core";
import { spare, tablet } from "../detail/settings";
import { gather } from "../draw/batch";
import { spirals } from "../stairs/spirals";
import { bridging, type Deck, deck, goes, younger } from "./decks";
import { parted } from "./reach.ts";

const LATER = 500;

export const buildBridges = async ({
  scene,
  stands,
  land,
  decks,
  wait,
}: {
  scene: THREE.Scene;
  stands: (held: ReturnType<typeof gather>) => void;
  land: Promise<unknown>;
  decks: Deck[];
  wait: (ms: number) => Promise<unknown>;
}): Promise<void> => {
  spirals(
    scene,
    decks.flatMap((d) => d.spirals ?? []),
  );
  const all = new THREE.Group();
  await land.catch(() => null);
  for (let left: Deck[] = decks; left.length; await wait(LATER)) {
    const [near, rest] = parted(left, me.x, me.y, spare ? tablet.bridgeReach : Infinity);
    left = rest;
    for (const d of near) {
      deck(all, d, decks);
      const g = all.children[all.children.length - 1],
        held = gather(scene, g, SHARED);
      stands(held);
      if (g.children.length) scene.add(g);
      if (!d.closed && younger(d)) goes(held, g, d.rings[0][0], d.when);
    }
    if (near.length) bridging();
  }
};
