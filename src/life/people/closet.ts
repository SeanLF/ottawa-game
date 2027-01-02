import type * as THREE from "three";
import { unpack } from "../../base/packed/packed";
import { once } from "../../base/core/once";

const ANEW: Record<string, string> = { horse: "horse-2", "cart-horse": "horse-2" };
export const sheet = (id: string): Promise<THREE.Texture> =>
  once(`sheet ${id}`, () => unpack(`/models/folk/${ANEW[id] ?? id}.ktx2`));
