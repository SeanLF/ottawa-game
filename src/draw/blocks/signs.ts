import * as THREE from "three/webgpu";
import {
  Fn,
  dFdx,
  dFdy,
  float,
  ivec2,
  max,
  mix,
  perspectiveDepthToViewZ,
  positionView,
  screenSize,
  screenUV,
  step,
  texture,
  textureSize,
  uniform,
  vec2,
} from "three/tsl";

type F = THREE.Node<"float">;
type V2 = THREE.Node<"vec2">;
const SLACK = 6,
  scenes = new WeakMap<THREE.Object3D, THREE.Scene>(),
  city = {
    depth: texture(new THREE.DepthTexture(1, 1, THREE.FloatType)),
    shift: uniform(new THREE.Vector2()),
    range: uniform(new THREE.Vector2(0.1, 1000)),
  };
export const signsOf = (scene: THREE.Object3D): THREE.Scene => {
  const kept = scenes.get(scene) ?? new THREE.Scene();
  scenes.set(scene, kept);
  return kept;
};
export const sign = (scene: THREE.Object3D, drawn: THREE.Object3D): THREE.Object3D => {
  const place = new THREE.Object3D(),
    signs = signsOf(scene);
  place.addEventListener("added", () => signs.add(drawn));
  place.addEventListener("removed", () => signs.remove(drawn));
  scene.add(place);
  return place;
};
export const shiftOf = (steady: THREE.Matrix4, shaken: THREE.Matrix4): [number, number] => [
  (steady.elements[8] - shaken.elements[8]) / 2,
  (shaken.elements[9] - steady.elements[9]) / 2,
];
export const against = (
  depth: THREE.Texture,
  { near, far }: { near: number; far: number },
  shift: [number, number],
) => {
  city.depth.value = depth;
  city.range.value.set(near, far);
  city.shift.value.set(...shift);
};
export const uncovered = Fn(() => {
  const size = vec2(textureSize(city.depth) as never) as unknown as V2,
    at = screenUV.add(city.shift).mul(size).sub(0.5),
    corner = at.floor(),
    part = at.fract(),
    own = positionView.z.negate(),
    texel = screenSize.div(size),
    slope = max(dFdx(own).abs().mul(texel.x), dFdy(own).abs().mul(texel.y)),
    front = own.div(slope.mul(SLACK).div(own).add(1)).toVar(),
    open = (x: number, y: number): F => {
      const texelAt = ivec2(corner.add(vec2(x, y)).clamp(vec2(0), size.sub(1)) as never),
        depth = float(city.depth.load(texelAt as never).r as never);
      return step(front, perspectiveDepthToViewZ(depth, city.range.x, city.range.y).negate()) as unknown as F;
    };
  return mix(mix(open(0, 0), open(1, 0), part.x), mix(open(0, 1), open(1, 1), part.x), part.y);
}) as unknown as () => F;
