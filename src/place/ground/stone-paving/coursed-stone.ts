import * as THREE from "three";
import told from "./coursed-stone.json" with { type: "json" };

export const coursed = (): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    name: "coursed stone",
    side: THREE.DoubleSide,
    roughness: 0.85,
    vertexColors: true,
  });
export const fileOf = (file: string, level: string): string => {
  const whole =
    (level === "close" ? undefined : (told.distant as Record<string, string>)[file]) ??
    (told.redrawn as Record<string, string>)[file] ??
    (level === "far" ? file : ((told.models as Record<string, string>)[file] ?? file));
  return `${whole}${level === "mid" ? "-2" : ""}-${level}`;
};
