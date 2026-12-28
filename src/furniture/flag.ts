import * as THREE from "three";
import atlas from "../embassies/atlas.json" with { type: "json" };
import { named } from "../draw/blocks/named.ts";

const COUNTRIES = atlas.countries as string[];
export const flagCloth = (country: string, fine: boolean): THREE.BufferGeometry => {
  const index = COUNTRIES.indexOf(country);
  if (index < 0) throw new Error(`no flag cell for ${country}`);
  const g = new THREE.PlaneGeometry(2.4, 1.8, fine ? 20 : 8, fine ? 12 : 6).translate(1.3, 0, 0),
    count = g.getAttribute("position").count;
  g.setAttribute("flag", new THREE.BufferAttribute(new Float32Array(count).fill(index), 1));
  return g;
};
export const flagMakers = {
  flag_cloth_canada: (fine: boolean) => flagCloth("ca", fine),
  flag_cloth_ontario: (fine: boolean) => flagCloth("on", fine),
  flag_cloth_ottawa: (fine: boolean) => flagCloth("ot", fine),
};
export const isFlagShape = (shape: string): boolean => shape.startsWith("flag_cloth_");
let cached: THREE.Material | null = null;
export const flagMaterial = (): THREE.Material => {
  if (cached) return cached;
  const texture = new THREE.TextureLoader().load("/embassy-flags.webp");
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  cached = named(
    "country flag",
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, forceSinglePass: true }),
  );
  return cached;
};
