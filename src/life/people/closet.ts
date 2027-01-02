import type * as THREE from "three";
import { once } from "../../base/core/once.ts";
import { unpack } from "../../base/packed/packed.ts";

const ANEW: Record<string, string> = { horse: "horse-2", "cart-horse": "horse-2" };
export const sheet = (id: string): Promise<THREE.Texture> =>
  once(`sheet ${id}`, () => unpack(`/models/folk/${ANEW[id] ?? id}.ktx2`));
