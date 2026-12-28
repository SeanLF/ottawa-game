import type { WebGLRenderer } from "three";
import * as THREE from "three/webgpu";
import {
  Discard,
  dot,
  Fn,
  fract,
  length,
  positionGeometry,
  screenCoordinate,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { holder } from "../core/holder.ts";

const LEAST = 0.02;
export const smear = (renderer: WebGLRenderer) => {
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    scene = new THREE.Scene(),
    size = new THREE.Vector2(),
    much = uniform(0),
    heart = uniform(new THREE.Vector2(0.5, 0.5)),
    wide = uniform(1.6),
    seen = texture(holder(0, 0, 0, 255)),
    at = varying(uv()),
    sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.NodeMaterial());
  Object.assign(sheet.material, {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    vertexNode: vec4(positionGeometry.xy, 0, 1),
    fragmentNode: Fn(() => {
      const away = at.sub(heart),
        far = length(away.mul(vec2(wide, 1))),
        edge = smoothstep(0.3, 0.95, far).mul(much),
        grain = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189)),
        sum = vec3(0).toVar();
      Discard(edge.lessThan(0.01));
      for (let k = 0; k < 12; k += 1)
        sum.addAssign(
          texture(
            seen,
            at.sub(
              away
                .mul(edge)
                .mul(0.34 / 12)
                .mul(grain.add(k)),
            ),
          ).rgb,
        );
      return vec4(sum.div(12), smoothstep(0, 0.25, edge));
    })(),
  });
  sheet.frustumCulled = false;
  scene.add(sheet);
  let empty = true;
  return (k: number, x = 0.5, y = 0.5): void => {
    if (k < LEAST) {
      if (k === 0 && !empty) {
        seen.value.dispose();
        seen.value = holder(0, 0, 0, 0);
        empty = true;
      }
      return;
    }
    renderer.getDrawingBufferSize(size);
    const image = seen.value.image as { width: number; height: number };
    if (image.width !== size.x || image.height !== size.y) {
      seen.value.dispose();
      seen.value = new THREE.FramebufferTexture(size.x, size.y);
      seen.value.minFilter = seen.value.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(seen.value);
    empty = false;
    much.value = k;
    heart.value.set(x, y);
    wide.value = size.x / size.y;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.render(scene, eye);
    renderer.autoClear = autoClear;
  };
};
