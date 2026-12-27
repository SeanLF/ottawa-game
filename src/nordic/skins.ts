import * as THREE from "three";
import type { Skin } from "./soup.ts";

const loader = new THREE.TextureLoader(), FINE = 8;
const picture = (name: string, colour: boolean): THREE.Texture => { const t = loader.load(`/nordic/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = FINE; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
const laid = (name: string, roughness: number, bump: number, metalness = 0) => new THREE.MeshStandardMaterial({ name: `nordic ${name}`, map: picture(name, true), normalMap: picture(`${name}-n`, false), normalScale: new THREE.Vector2(bump, bump), vertexColors: true, roughness, metalness, side: THREE.DoubleSide });
export const skins: Record<Skin, THREE.MeshStandardMaterial> = {
  brick: laid("brick", 0.88, 0.8), ashlar: laid("ashlar", 0.82, 0.8), rubble: laid("rubble", 0.92, 1), render: laid("render", 0.94, 0.5), boards: laid("boards", 0.62, 0.7), slate: laid("slate", 0.55, 0.9), seam: laid("seam", 0.42, 0.8, 0.35),
  paint: new THREE.MeshStandardMaterial({ name: "nordic paint", vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ name: "nordic glass", vertexColors: true, roughness: 0.06, metalness: 0.6, envMapIntensity: 1.1, side: THREE.DoubleSide }),
  shop: new THREE.MeshStandardMaterial({ name: "nordic shop glass", vertexColors: true, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.6, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
  glow: new THREE.MeshStandardMaterial({ name: "nordic glow", vertexColors: true, roughness: 0.9, emissive: "#ffb765", side: THREE.DoubleSide }),
  lit: new THREE.MeshStandardMaterial({ name: "nordic lit", vertexColors: true, roughness: 0.12, metalness: 0.3, emissive: "#ffb765", side: THREE.DoubleSide }),
};
export const setts = (road: THREE.Texture, edge: number) => {
  road.channel = 1;
  return new THREE.MeshStandardMaterial({ name: "nordic setts", map: picture("setts", true), normalMap: picture("setts-n", false), roughnessMap: picture("setts-r", false), roughness: 1, alphaMap: road, alphaTest: edge, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
};
