import type * as THREE from "three";
import { live } from "./live";
import { settle } from "./tables";
import { things } from "./things";

export const shell = (scene: THREE.Scene) => {
  const put = things(scene);
  live.on((now, old) => { if (now.tune !== old.tune) settle(now.tune); });
  live.follow();
  return put;
};
