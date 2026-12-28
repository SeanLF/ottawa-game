import type * as THREE from "three";
import type { Exhibit } from "./items-layout.ts";

export interface Source {
  name: string;
  list(): Promise<Exhibit[]>;
  make(id: string): Promise<THREE.Object3D>;
}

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
