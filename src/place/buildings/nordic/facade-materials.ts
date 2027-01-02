import * as THREE from "three";
import { family, type Variant } from "../../../base/contracts/material-looks.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import type { Skin } from "./mesh-buffers.ts";

const loader = new THREE.TextureLoader(),
  FINE = 8;
const picture = (name: string, colour: boolean): THREE.Texture => {
  const t = loader.load(`/nordic/${name}.webp`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = FINE;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const laid = (name: Variant<"nordic">, roughness: number, bump: number, metalness = 0) =>
  named(
    family("nordic", name),
    new THREE.MeshStandardMaterial({
      map: picture(name, true),
      normalMap: picture(`${name}-n`, false),
      normalScale: new THREE.Vector2(bump, bump),
      vertexColors: true,
      roughness,
      metalness,
      side: THREE.DoubleSide,
    }),
  );
export const skins: Record<Skin, THREE.MeshStandardMaterial> = {
  brick: laid("brick", 0.88, 0.8),
  ashlar: laid("ashlar", 0.82, 0.8),
  rubble: laid("rubble", 0.92, 1),
  render: laid("render", 0.94, 0.5),
  boards: laid("boards", 0.62, 0.7),
  slate: laid("slate", 0.55, 0.9),
  seam: laid("seam", 0.42, 0.8, 0.35),
  copper: named(
    family("nordic", "copper"),
    new THREE.MeshStandardMaterial({
      map: picture("seam", true),
      normalMap: picture("seam-n", false),
      normalScale: new THREE.Vector2(0.8, 0.8),
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  ),
  paint: named(
    family("nordic", "paint"),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      side: THREE.DoubleSide,
    }),
  ),
  glass: named(
    family("nordic", "glass"),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.06,
      metalness: 0.6,
      envMapIntensity: 1.1,
      side: THREE.DoubleSide,
    }),
  ),
  shop: named(
    family("nordic", "shop glass"),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.05,
      metalness: 0.9,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  ),
  glow: named(
    family("nordic", "glow"),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      emissive: "#ffb765",
      side: THREE.DoubleSide,
    }),
  ),
  lit: named(
    family("nordic", "lit"),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.12,
      metalness: 0.3,
      emissive: "#ffb765",
      side: THREE.DoubleSide,
    }),
  ),
};
