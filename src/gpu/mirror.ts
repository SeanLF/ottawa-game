import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  cameraWorldMatrix,
  clearcoatNormalView,
  clearcoatRoughness,
  pmremTexture,
  positionViewDirection,
  reflectVector,
  renderGroup,
  roughness,
  uniform,
} from "three/tsl";

type Light = Node<"vec3"> & { addAssign: (v: Node<"vec3">) => void };
export const mirror = { map: null as THREE.Texture | null, much: uniform(1).setGroup(renderGroup) };
export class Mirror extends THREE.LightingNode {
  override setup(builder: THREE.NodeBuilder): undefined {
    if (!mirror.map) return;
    const { radiance, lightingModel } = builder.context as unknown as {
      radiance: Light;
      lightingModel: { clearcoatRadiance?: Light | null };
    };
    radiance.addAssign(pmremTexture(mirror.map, reflectVector, roughness).mul(mirror.much) as unknown as Node<"vec3">);
    const coat = lightingModel.clearcoatRadiance;
    if (!coat) return;
    const way = positionViewDirection.negate().reflect(clearcoatNormalView).transformDirection(cameraWorldMatrix);
    coat.addAssign(pmremTexture(mirror.map, way, clearcoatRoughness).mul(mirror.much) as unknown as Node<"vec3">);
  }
}
export const reflecting = (): never => new Mirror() as never;
