import * as THREE from "three/webgpu";
import {
  builtinAOContext,
  diffuseColor,
  mix,
  mrt,
  normalView,
  output,
  packNormalToRGB,
  pass,
  renderOutput,
  sample,
  screenUV,
  unpackRGBToNormal,
  vec3,
  vec4,
  velocity,
} from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { traa } from "three/addons/tsl/display/TRAANode.js";

const CONTRAST = 0.4,
  COLOUR = 1.12;
export type Part = "ao" | "gi" | "traa" | "bloom";
const shown = (picture: THREE.Node<"vec4">, tone: THREE.ToneMapping): THREE.Node<"vec4"> => {
  const seen = renderOutput(picture, tone, THREE.SRGBColorSpace) as unknown as THREE.Node<"vec4">,
    c = seen.rgb.clamp(0, 1),
    firm = mix(c, c.mul(c).mul(c.mul(-2).add(3)), CONTRAST);
  return vec4(mix(vec3(firm.dot(vec3(0.2126, 0.7152, 0.0722))), firm, COLOUR), 1);
};
const SHADE = 0.75;
export const once = (
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  on: ReadonlySet<string>,
  tone: THREE.ToneMapping,
): { line: THREE.RenderPipeline; main: THREE.PassNode } => {
  const line = new THREE.RenderPipeline(renderer),
    steady = on.has("traa"),
    main = pass(scene, camera, { samples: steady ? 0 : 4 }),
    depth = main.getTextureNode("depth");
  if (steady) main.setMRT(mrt({ output, velocity }));
  let picture = main.getTextureNode() as unknown as THREE.Node<"vec4">;
  if (on.has("ao")) {
    const dark = ao(depth, null as never, camera);
    dark.resolutionScale = 0.5;
    dark.radius.value = 1.6;
    dark.thickness.value = 1.2;
    dark.scale.value = 1.25;
    dark.useTemporalFiltering = steady;
    picture = vec4(picture.rgb.mul(mix(1, dark.getTextureNode().sample(screenUV).r, SHADE)), 1);
  }
  if (steady) picture = traa(picture, depth, main.getTextureNode("velocity"), camera) as unknown as THREE.Node<"vec4">;
  if (on.has("bloom")) picture = picture.add(bloom(picture, 0.06, 0.5, 1.6)) as THREE.Node<"vec4">;
  line.outputColorTransform = false;
  line.outputNode = shown(picture, tone);
  return { line, main };
};
export const pipe = (
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  on: ReadonlySet<string>,
  tone: THREE.ToneMapping,
): THREE.RenderPipeline => {
  const line = new THREE.RenderPipeline(renderer),
    first = pass(scene, camera, { samples: 0 }),
    main = pass(scene, camera, { samples: on.has("traa") ? 0 : 4 });
  first.transparent = false;
  first.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
  first.getTexture("output").type = THREE.UnsignedByteType;
  const normal = sample((at) => unpackRGBToNormal(first.getTextureNode().sample(at).rgb)),
    depth = first.getTextureNode("depth");
  if (on.has("ao")) {
    const dark = ao(depth, normal, camera);
    dark.resolutionScale = 0.5;
    dark.radius.value = 1.6;
    dark.thickness.value = 1.2;
    dark.scale.value = 1.25;
    dark.useTemporalFiltering = on.has("traa");
    main.contextNode = builtinAOContext(dark.getTextureNode().sample(screenUV).r);
  }
  let picture = main.getTextureNode() as unknown as THREE.Node<"vec4">;
  if (on.has("gi")) {
    main.setMRT(mrt({ output, diffuseColor }));
    main.getTexture("diffuseColor").type = THREE.UnsignedByteType;
    const near = ssgi(main.getTextureNode(), depth, normal as never, camera);
    near.sliceCount.value = 1;
    near.stepCount.value = 8;
    near.radius.value = 5;
    near.giIntensity.value = 2;
    near.resolutionScale = 0.5;
    picture = vec4(picture.rgb.add(main.getTextureNode("diffuseColor").rgb.mul(near.getGINode().rgb)), 1);
  }
  if (on.has("traa"))
    picture = traa(picture, depth, first.getTextureNode("velocity"), camera) as unknown as THREE.Node<"vec4">;
  if (on.has("bloom")) picture = picture.add(bloom(picture, 0.06, 0.5, 1.6)) as THREE.Node<"vec4">;
  line.outputColorTransform = false;
  line.outputNode = shown(picture, tone);
  return line;
};
