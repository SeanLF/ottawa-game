import * as THREE from "three";

const walls = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide, roughness: 0.85 });
  m.name = "housewall";
  return m;
};
const glass = () => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0 });
  m.name = "houseglass";
  return m;
};
const cast = () => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.name = "housedepth";
  return m;
};
export const skins = { walls: walls(), glass: glass(), cast: cast() };
