import * as THREE from "three";
import type { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import type ClusteredLightsNode from "three/addons/tsl/lighting/ClusteredLightsNode.js";
import { nodesOf } from "../../rendering/standin.ts";

const size = new THREE.Vector2();
export const sizesLamps = (renderer: THREE.WebGLRenderer, room: THREE.Scene): void => {
  const lighting = nodesOf(renderer)?.lighting as ClusteredLighting | undefined;
  if (!lighting) return;
  renderer.getDrawingBufferSize(size);
  (lighting.getNode(room) as ClusteredLightsNode).setSize(size.x, size.y);
};
