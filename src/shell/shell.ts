import type * as THREE from "three";
import { live } from "./live";
import { settle } from "./tables";
import type { Block } from "../city/block";
import { buildings } from "./buildings";
import { things } from "./things";

export const shell = (scene: THREE.Scene, blocks: Map<string, Block>) => {
  const put = things(scene), books = buildings(blocks);
  live.on((now, old) => { if (now.tune !== old.tune) settle(now.tune); });
  live.follow();
  return { ...put, gone: books.gone, books };
};
