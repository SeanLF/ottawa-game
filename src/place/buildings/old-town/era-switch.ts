import type * as THREE from "three";
import { oldWave, past } from "../../../base/core/old-city-check.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import type { Marked } from "../../../base/core/versioned-map.ts";
import { bridging } from "../../ground/bridges/bridge-decks.ts";
import type { Block } from "../../ground/city-blocks/block.ts";
import { drives } from "../../ground/roads/road-network.ts";
import { signs } from "../building-models/shop-signs.ts";
import type { houses } from "../houses/index.ts";
import { standingIn } from "./era-pick.ts";
import type { Town } from "./old-houses.ts";

const nowhere = () => false;

export const ageing = ({
  scene,
  blocks,
  height,
  homes,
  again,
}: {
  scene: THREE.Scene;
  blocks: Marked<string, Block>;
  height: () => (x: number, y: number) => number | null;
  homes: () => ReturnType<typeof houses>;
  again: number;
}) => {
  const aged: {
    now: Town | null;
    asked: boolean;
    homes: ReturnType<typeof houses> | null;
    models: { own: ReadonlySet<number>; today: ReadonlySet<number> } | null;
  } = { now: null, asked: false, homes: null, models: null };
  const old = (): boolean => past() || oldWave();
  const ask = (): void => {
    aged.asked = true;
    Promise.all([import("./old-houses.ts"), drives()])
      .then(([m, { ways }]) => {
        aged.now = m.town(scene, blocks, height(), ways);
      })
      .catch((e) => {
        console.warn("no old houses", String(e));
        setTimeout(() => {
          aged.asked = false;
        }, again);
      });
  };
  return {
    aged,
    stand: (): ReadonlyMap<string, Block> => standingIn(old(), aged.now?.all, blocks),
    step: (): void => {
      bridging();
      if (!old()) {
        aged.now?.leave();
        return;
      }
      if (!aged.asked) ask();
      aged.now?.step();
    },
    hangs: (): void => {
      if (past()) aged.now?.up.forEach((t: Block) => signs(t, me.x, me.y, nowhere, homes()));
    },
  };
};
