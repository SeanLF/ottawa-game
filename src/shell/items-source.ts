import * as THREE from "three";
import type { Exhibit } from "./items-layout.ts";

export interface Source {
  name: string;
  front?: number;
  list(): Promise<Exhibit[]>;
  make(id: string): Promise<THREE.Object3D>;
}

export const centred = (object: THREE.Object3D, floored = false): THREE.Group => {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object),
    group = new THREE.Group();
  object.position.x -= (box.min.x + box.max.x) / 2;
  object.position.z -= (box.min.z + box.max.z) / 2;
  group.add(object);
  if (floored) group.userData.foot = 0;
  return group;
};

export const FRONT_EAST = -Math.PI / 2;

export interface Gathered {
  exhibits: Exhibit[];
  failed: string[];
}

export const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const gather = async (sources: readonly Source[]): Promise<Gathered> => {
  const settled = await Promise.allSettled(sources.map((source) => Promise.resolve().then(() => source.list())));
  const exhibits: Exhibit[] = [],
    failed: string[] = [];
  for (const [k, result] of settled.entries()) {
    if (result.status === "fulfilled") exhibits.push(...result.value);
    else failed.push(`${sources[k].name}: ${reasonOf(result.reason)}`);
  }
  return { exhibits, failed };
};
