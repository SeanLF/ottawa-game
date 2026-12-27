import * as THREE from "three/webgpu";
import {
  builtinAOContext,
  toneMapping,
  uniform,
  workingToColorSpace,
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
import type { CityView, RoomView } from "../contracts/picture";
import { owned } from "./scene-pipes";
import { rooms } from "./shapes";

const CONTRAST = 0.4,
  COLOUR = 1.12;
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
  tone: THREE.ToneMapping,
) => {
  const eye = camera.clone(),
    line = new THREE.RenderPipeline(renderer),
    main = pass(scene, eye, { samples: 0 }),
    depth = main.getTextureNode("depth"),
    dark = ao(depth, null as never, eye);
  main.setMRT(mrt({ output, velocity }));
  dark.resolutionScale = 0.5;
  dark.radius.value = 1.6;
  dark.thickness.value = 1.2;
  dark.scale.value = 1.25;
  dark.useTemporalFiltering = true;
  const raw = main.getTextureNode() as unknown as THREE.Node<"vec4">,
    shaded = vec4(raw.rgb.mul(mix(1, dark.getTextureNode().sample(screenUV).r, SHADE)), 1),
    steady = traa(shaded, depth, main.getTextureNode("velocity"), eye),
    glow = bloom(steady, 0.06, 0.5, 1.6),
    picture = steady.add(glow) as THREE.Node<"vec4">;
  line.outputColorTransform = false;
  line.outputNode = shown(picture, tone);
  return {
    line,
    eye,
    dispose: () => {
      line.dispose();
      glow.dispose();
      steady.dispose();
      dark.dispose();
      main.dispose();
    },
  };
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

type Room = RoomView<THREE.Scene, THREE.PerspectiveCamera>;
type RoomPicture = readonly [Room] | readonly [CityView<THREE.Scene, THREE.PerspectiveCamera>, Room];
export class RoomPass extends THREE.PassNode {
  private clearColor = new THREE.Color();

  constructor(view: Room) {
    super(THREE.PassNode.COLOR, view.scene, view.camera, { samples: 0 });
    rooms.add(view.scene);
  }

  use(view: Room): void {
    this.camera = view.camera;
  }

  override updateBefore(frame: THREE.NodeFrame): boolean | undefined {
    const renderer = frame.renderer;
    if (!renderer) return;
    renderer.getClearColor(this.clearColor);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    try {
      return super.updateBefore(frame);
    } finally {
      renderer.setClearColor(this.clearColor, alpha);
    }
  }
}

export const compose = (renderer: THREE.WebGPURenderer, roomPass: RoomPass, cityPass?: THREE.PassNode) => {
  const exposure = uniform(1),
    passes = cityPass ? [cityPass, roomPass] : [roomPass],
    line = new THREE.RenderPipeline(renderer);
  const [bottom, top] = passes.map((layer) => {
    const raw = layer.getTextureNode() as unknown as THREE.Node<"vec4">,
      alpha = raw.a,
      room = layer === roomPass,
      colour = room ? vec4(raw.rgb.div(alpha.max(0.0001)), alpha) : raw;
    return { alpha, rgb: toneMapping(THREE.AgXToneMapping, room ? 1 : exposure, colour).rgb };
  });
  const rgb = top ? bottom.rgb.mul(top.alpha.oneMinus()).add(top.rgb.mul(top.alpha)) : bottom.rgb.mul(bottom.alpha);
  line.outputColorTransform = false;
  line.outputNode = workingToColorSpace(vec4(rgb, 1), THREE.SRGBColorSpace);
  const draw = (next: RoomPicture, cityExposure: number): void => {
    exposure.value = cityExposure;
    roomPass.use(next.length === 2 ? next[1] : next[0]);
    if (cityPass && next.length === 2) cityPass.camera = next[0].camera;
    line.render();
  };
  return {
    draw,
    dispose: () => line.dispose(),
  };
};

export const doorways = (roomPass: (room: Room) => RoomPass) => {
  const group = new THREE.Group(),
    exposure = uniform(1),
    make = (room: Room) => {
      const layer = roomPass(room),
        geometry = new THREE.PlaneGeometry(),
        material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
        texture = layer.getTextureNode() as unknown as THREE.Node<"vec4">;
      material.colorNode = texture.context({ getUV: () => screenUV }).rgb.div(exposure.max(0.0001));
      return {
        layer,
        geometry,
        material,
        meshes: [] as THREE.Mesh[],
        dispose: () => {
          material.dispose();
          geometry.dispose();
        },
      };
    },
    scenes = owned<THREE.Scene, ReturnType<typeof make>>();
  const draw = (view: CityView<THREE.Scene, THREE.PerspectiveCamera>, cityExposure: number, show: () => void): void => {
    exposure.value = cityExposure;
    for (const { room, openings } of view.doorways ?? []) {
      const kept = scenes.get(room.scene, () => make(room));
      kept.layer.use(room);
      for (const [i, opening] of openings.entries()) {
        const { at, out, low, high, half } = opening;
        const mesh = kept.meshes[i] ?? new THREE.Mesh(kept.geometry, kept.material);
        kept.meshes[i] = mesh;
        mesh.position.set(at[0], (low + high) / 2, -at[1]);
        mesh.rotation.y = Math.atan2(out[0], -out[1]);
        mesh.scale.set(2 * half, high - low, 1);
        group.add(mesh);
      }
    }
    view.scene.add(group);
    try {
      show();
    } finally {
      view.scene.remove(group);
      group.clear();
    }
  };
  return { draw, drop: scenes.drop };
};
