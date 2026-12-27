import * as THREE from "three";

export const shadow = (): THREE.ShadowMaterial =>
  new THREE.ShadowMaterial({
    color: 0x0b1420,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });
