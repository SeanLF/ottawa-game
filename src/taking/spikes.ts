import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { solid } from "../fly/parts";
import { rod, soft, tinted } from "../rides/parts";
import type { Pose } from "./bar.ts";

const BLACK = 0x1b1d1f,
  STEEL = 0xb9bec4,
  YELLOW = 0xe0b52a,
  EACH = 0.3,
  FEW = 0.12;
/** The strip with spikes that the police pull across a lane: `long` metres, flat on the street. */
export const spikes = (scene: THREE.Scene, long: number): ((at: (Pose & { z: number }) | null) => void) => {
  const parts = [
    tinted(soft(0.34, 0.03, long, 0.012).translate(0, 0.015, 0), BLACK),
    ...[-1, 1].map((s) => tinted(soft(0.36, 0.036, 0.22, 0.012).translate(0, 0.018, (s * (long - 0.22)) / 2), YELLOW)),
  ];
  for (let l = -long / 2 + EACH; l < long / 2 - EACH / 2; l += EACH)
    for (const s of [-1, 1])
      parts.push(rod([s * 0.09, 0.02, l + s * FEW * 0.5], [s * 0.05, 0.1, l + s * FEW * 0.5], 0.009, STEEL));
  const floor = { value: 0 },
    strip = solid(mergeGeometries(parts), floor, { roughness: 0.6 });
  strip.name = "spike strip";
  strip.visible = false;
  scene.add(strip);
  return (at) => {
    strip.visible = at !== null;
    if (!at) return;
    floor.value = at.z;
    strip.position.set(at.x, at.z + 0.01, -at.y);
    strip.rotation.y = at.face;
  };
};
