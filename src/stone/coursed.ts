import * as THREE from "three";
import told from "./coursed.json" with { type: "json" };

export const coursed = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    name: "coursed stone",
    side: THREE.DoubleSide,
    roughness: 0.85,
    vertexColors: true,
  });
export const fileOf = (file: string, level: string): string => {
  const whole =
    (told.redrawn as Record<string, string>)[file] ??
    (level === "far" ? file : ((told.models as Record<string, string>)[file] ?? file));
  return `${whole}${level === "mid" ? "-2" : ""}-${level}`;
};
