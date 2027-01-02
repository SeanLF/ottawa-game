import type * as THREE from "three";
import { unpack } from "../../base/asset-loading/ktx2-loader.ts";
import { once } from "../../base/core/load-once.ts";

const ANEW: Record<string, string> = { horse: "horse-2", "cart-horse": "horse-2" };
export const sheet = (id: string): Promise<THREE.Texture> =>
  once(`sheet ${id}`, () => unpack(`/models/folk/${ANEW[id] ?? id}.ktx2`));
