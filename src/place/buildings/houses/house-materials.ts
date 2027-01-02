import * as THREE from "three";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";

const walls = () =>
  named("housewall", new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide, roughness: 0.85 }));
const glass = () => named("houseglass", new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0 }));
const cast = () => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.name = "housedepth";
  return m;
};
export const skins = { walls: walls(), glass: glass(), cast: cast() };
