import * as THREE from "three/webgpu";
import { getNormalFromDepth, getViewPosition, sample, screenUV, smoothstep, step, uniform, vec4 } from "three/tsl";
import { ssr } from "three/addons/tsl/display/SSRNode.js";
import rules from "./mirrored.json" with { type: "json" };

type V4 = THREE.Node<"vec4">;
interface Seen {
  picture: THREE.TextureNode<"vec4">;
  depth: THREE.TextureNode;
  rough: THREE.Node<"float">;
  eye: THREE.PerspectiveCamera;
  wet: () => number;
}
export const mirrored = ({ picture, depth, rough, eye, wet }: Seen) => {
  const back = uniform(eye.projectionMatrixInverse),
    much = uniform(0),
    size = new THREE.Vector2(),
    normal = sample((at) => getNormalFromDepth(at as never, depth.value as never, back) as never),
    smooth = smoothstep(rules.rough[1], rules.rough[0], rough).mul(step(0.02, rough)),
    seen = ssr(
      picture,
      depth,
      normal as never,
      {
        metalnessNode: smooth.mul(much) as never,
        roughnessNode: rough as never,
        camera: eye,
      } as never,
    ),
    draw = seen.updateBefore.bind(seen),
    toEye = getViewPosition(screenUV, depth.sample(screenUV).r as never, back)
      .normalize()
      .negate(),
    facing = toEye.dot(normal.sample(screenUV) as never).clamp(0, 1),
    glance = facing.oneMinus().pow(5).mul(0.96).add(0.04),
    found = seen.getTextureNode() as unknown as V4;
  seen.maxDistance.value = rules.high;
  seen.thickness.value = rules.thick;
  seen.quality.value = rules.quality;
  seen.updateBefore = (frame) => {
    much.value = Math.min(1, wet());
    if (much.value > 0.01) return draw(frame);
    const { width, height } = (frame.renderer as THREE.WebGPURenderer).getDrawingBufferSize(size);
    seen.setSize(width, height);
    return undefined;
  };
  const ends = smoothstep(rules.fades[1], rules.fades[0], found.a),
    share = glance.mul(smooth, much, ends, smoothstep(0, 2, found.a)) as unknown as THREE.Node<"float">;
  return {
    over: (under: THREE.Node<"vec3">): THREE.Node<"vec3"> =>
      under.mul(share.oneMinus()).add(found.rgb.mul(glance, much, ends)) as unknown as THREE.Node<"vec3">,
    drawAt: (part: number): void => {
      seen.resolutionScale = part * rules.share;
    },
    dispose: (): void => seen.dispose(),
  };
};
export const withRough = (moved: THREE.Node, rough: THREE.Node<"float">): V4 => vec4(moved as never, 0, rough) as V4;
