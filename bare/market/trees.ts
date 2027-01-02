import { float, instanceIndex, mix, texture, uv, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import type { Block } from "../../src/place/ground/city-blocks/block.ts";
import { Leaf, Stuff } from "../../src/place/rendering/light.ts";
import { evenly } from "../../src/place/rendering/texture-sets.ts";
import { type dresser, woods } from "../plain.ts";
export const grown = (
  blocks: Iterable<Block>,
  close: (x: number, y: number) => boolean,
  fit: ReturnType<typeof dresser>["fit"],
): Promise<THREE.Mesh[]> => {
  const made = new Map<string, THREE.Material>();
  const skin = (key: string, { map }: { map?: THREE.Texture | null }): THREE.Material => {
    const had = made.get(key);
    if (had || !map) return had!;
    const seen = texture(map, uv()),
      tree = instanceIndex.toFloat().mul(0.618).fract();
    if (key.startsWith("bark")) {
      const m = new Stuff({ roughness: 0.95 });
      m.colorNode = seen.rgb.mul(0.7);
      made.set(key, m);
      return m;
    }
    const m = new Leaf({ side: THREE.DoubleSide, roughness: 0.55 }),
      own = mix(vec3(evenly(seen.rgb)), seen.rgb, 0.8).mul(mix(vec3(0.62, 0.7, 0.5), vec3(0.82, 0.78, 0.52), tree));
    m.colorNode = own;
    m.opacityNode = seen.a;
    m.alphaTest = 0.42;
    m.thicknessColorNode = own.mul(vec3(1.5, 1.7, 0.5)) as never;
    Object.assign(m, {
      thicknessDistortionNode: float(0.25),
      thicknessAmbientNode: float(0.12),
      thicknessAttenuationNode: float(0.5),
      thicknessPowerNode: float(3),
      thicknessScaleNode: float(1.4),
    });
    made.set(key, m);
    return m;
  };
  return woods(blocks, "gpu", { skin: skin as never, fit }, close) as Promise<never>;
};
