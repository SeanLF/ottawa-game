import type * as THREE from "three";
import { unpack } from "../packed/packed";
import { once } from "./once";

/** Sheets packed anew under another name: the small packing turned the dark coat of the horse red and green. */
const ANEW: Record<string, string> = { horse: "horse-2", "cart-horse": "horse-2" };
export const sheet = (id: string): Promise<THREE.Texture> =>
  once(`sheet ${id}`, () => unpack(`/models/folk/${ANEW[id] ?? id}.ktx2`));
