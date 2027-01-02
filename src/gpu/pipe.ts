import * as THREE from "three/webgpu";
import {
  builtinAOContext,
  uniform,
  diffuseColor,
  mix,
  mrt,
  normalView,
  output,
  packNormalToRGB,
  pass,
  roughness,
  rtt,
  sample,
  screenUV,
  smoothstep,
  unpackRGBToNormal,
  vec4,
  velocity,
} from "three/tsl";
import { uni } from "../core/core";
import { finished } from "../look/colours.ts";
import { guest } from "./guest";
import { after, inside } from "./after.ts";
import { overlay } from "./overlay.ts";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { sharpen } from "three/addons/tsl/display/SharpenNode.js";
import { taau } from "three/addons/tsl/display/TAAUNode.js";
import { traa } from "three/addons/tsl/display/TRAANode.js";
import { outlineOf } from "../contracts/arch.ts";
import type { Aperture, CityView, RoomView } from "../contracts/picture";
import { mirrored, withRough } from "./mirrored.ts";
import { owned } from "./scene-pipes";
import { rooms } from "./shapes";

export const TONE = THREE.NeutralToneMapping;
const SHADE = 0.75,
  CRISP = 0.15,
  FRESH = 0.1;
const clearOf = (scene: THREE.Scene, main: THREE.PassNode): THREE.Node<"float"> => {
  const reach = uniform(new THREE.Vector2(1e6, 2e6)).onRenderUpdate((_, self) => {
    if (scene.fog instanceof THREE.Fog) self.value.set(scene.fog.near, scene.fog.far * (scene.fog.near < 40 ? 0.4 : 1));
  });
  return smoothstep(reach.x, reach.y, main.getViewZNode().negate()).oneMinus() as unknown as THREE.Node<"float">;
};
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
  main.setMRT(mrt({ output, velocity: withRough(velocity, roughness) }));
  dark.radius.value = 1.6;
  dark.thickness.value = 1.2;
  dark.scale.value = 1.25;
  dark.useTemporalFiltering = true;
  const raw = main.getTextureNode() as unknown as THREE.Node<"vec4">,
    wet = mirrored({
      picture: main.getTextureNode() as never,
      depth: depth as never,
      rough: main.getTextureNode("velocity").sample(screenUV).a as never,
      eye,
      wet: () => uni.uWet.value + uni.uIce.value,
    }),
    shaded = rtt(
      vec4(
        wet
          .over(raw.rgb as never)
          .mul(mix(1, dark.getTextureNode().sample(screenUV).r, clearOf(scene, main).mul(SHADE))),
        1,
      ),
      null,
      null,
      { depthBuffer: false },
    ),
    steady = taau(shaded, depth, main.getTextureNode("velocity"), eye),
    glow = bloom(steady, 0.06, 0.5, 1.6),
    crisp = sharpen(steady.getTextureNode(), CRISP),
    picture = after(crisp.getTextureNode(), depth, scene, eye).add(glow) as THREE.Node<"vec4">;
  steady.currentFrameWeight = FRESH;
  line.outputColorTransform = false;
  line.outputNode = finished(picture, tone);
  return {
    line,
    eye,
    pass: main,
    drawAt: (share: number) => {
      main.setResolutionScale(share);
      shaded.setResolutionScale(share);
      glow.setResolutionScale(share / 2);
      dark.resolutionScale = share / 2;
      wet.drawAt(share);
    },
    dispose: () => {
      line.dispose();
      glow.dispose();
      crisp.dispose();
      steady.dispose();
      shaded.dispose();
      dark.dispose();
      wet.dispose();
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
  line.outputNode = finished(picture, tone);
  return line;
};

export const compilePassObjects = (
  renderer: THREE.WebGPURenderer,
  pass: THREE.PassNode,
  scene: THREE.Scene,
  camera: THREE.Camera,
  meshes: THREE.Mesh[],
): Promise<void> => {
  const target = renderer.getRenderTarget(),
    mrt = renderer.getMRT(),
    group = new THREE.Group(),
    culled = meshes.map((mesh) => mesh.frustumCulled);
  group.children = meshes;
  group.matrixWorldAutoUpdate = false;
  pass.renderTarget.samples = 0;
  pass.renderTarget.texture.type = renderer.getOutputBufferType();
  if (pass.renderTarget.depthTexture) pass.renderTarget.depthTexture.type = THREE.FloatType;
  renderer.setRenderTarget(pass.renderTarget);
  renderer.setMRT(pass.getMRT());
  for (const mesh of meshes) mesh.frustumCulled = false;
  try {
    return renderer.compileAsync(group, camera.clone(), scene);
  } finally {
    for (const [i, mesh] of meshes.entries()) mesh.frustumCulled = culled[i];
    renderer.setRenderTarget(target);
    renderer.setMRT(mrt);
  }
};

type Room = RoomView<THREE.Scene, THREE.PerspectiveCamera>;
export class RoomPass extends THREE.PassNode {
  private clearColor = new THREE.Color();
  private readonly eye: THREE.PerspectiveCamera;
  private city: THREE.PerspectiveCamera | null = null;

  constructor(view: Room) {
    const eye = view.camera.clone();
    super(THREE.PassNode.COLOR, view.scene, eye, { samples: 0 });
    this.eye = eye;
    this.setMRT(mrt({ output, velocity }));
    this.getTexture("velocity");
    rooms.add(view.scene);
  }

  use(view: Room, city: THREE.PerspectiveCamera, share: number): void {
    this.eye.copy(view.camera, false);
    this.city = city;
    this.setResolutionScale(share);
  }

  override updateBefore(frame: THREE.NodeFrame): boolean | undefined {
    const renderer = frame.renderer;
    if (!renderer || (renderer as unknown as { _precompilationState: unknown })._precompilationState) return;
    const view = this.city?.view;
    if (view?.enabled)
      this.eye.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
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

const NEAR = 1,
  DEEP = 2,
  FLAT = 0.01;
interface Lens {
  eye: THREE.PerspectiveCamera;
  share: number;
  exposure: number;
}
export const doorways = (roomPass: (room: Room) => RoomPass) => {
  const group = new THREE.Group(),
    exposure = uniform(1),
    make = (room: Room) => {
      const layer = roomPass(room),
        geometry = new THREE.BoxGeometry().translate(0, 0, -0.5),
        material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
        over = overlay(layer, exposure),
        texture = layer.getTextureNode() as unknown as THREE.Node<"vec4">;
      const arches = new Map<string, THREE.BufferGeometry>();
      const shape = ({ head, half, low, high, spring }: Aperture) => {
        if (!head || head === "flat") return geometry;
        const height = high - low,
          key = [head, half, height, spring].join("/");
        const had = arches.get(key);
        if (had) return had;
        const ring = outlineOf({ open: half, high: height, head, spring }),
          path = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x / (2 * half), y / height - 0.5))),
          arch = new THREE.ExtrudeGeometry(path, { depth: 1, bevelEnabled: false }).translate(0, 0, -1);
        arches.set(key, arch);
        return arch;
      };
      material.colorNode = texture.context({ getUV: () => screenUV }).rgb.div(exposure.max(0.0001));
      material.mrtNode = mrt({ velocity: vec4(layer.getTextureNode("velocity").sample(screenUV).xyz, 1) });
      return {
        layer,
        geometry,
        material,
        shape,
        meshes: [] as THREE.Mesh[],
        over,
        dispose: () => {
          for (const arch of arches.values()) arch.dispose();
          over.dispose();
          material.dispose();
          geometry.dispose();
        },
      };
    },
    scenes = owned<THREE.Scene, ReturnType<typeof make>>();
  const draw = (view: CityView<THREE.Scene, THREE.PerspectiveCamera>, lens: Lens, show: () => void): void => {
    exposure.value = lens.exposure;
    for (const { room, openings } of view.doorways ?? []) {
      const kept = scenes.get(room.scene, () => make(room));
      kept.layer.use(room, lens.eye, lens.share);
      for (const [i, opening] of openings.entries()) {
        const { at, out, low, high, half } = opening;
        const mesh = kept.meshes[i] ?? new THREE.Mesh(kept.geometry, kept.material);
        mesh.geometry = kept.shape(opening);
        kept.meshes[i] = mesh;
        mesh.position.set(at[0], (low + high) / 2, -at[1]);
        mesh.rotation.y = Math.atan2(out[0], -out[1]);
        const { x, z } = view.camera.position,
          before = (x - at[0]) * out[0] - (z + at[1]) * out[1];
        mesh.scale.set(2 * half, high - low, before < NEAR ? DEEP : FLAT);
        group.add(mesh);
      }
    }
    guest(view.scene, group, show);
  };
  const cover = (scene: THREE.Scene, room: Room, lens: Lens, show: () => void): void => {
    exposure.value = lens.exposure;
    const { layer, over } = scenes.get(room.scene, () => make(room));
    layer.use(room, lens.eye, lens.share);
    over.follow(room.camera, lens.eye);
    group.add(over.mesh);
    inside(room, () => {
      guest(scene, group, show);
    });
  };
  const shaders = (room: Room): THREE.Mesh[] => {
    const kept = scenes.get(room.scene, () => make(room));
    kept.meshes[0] ??= new THREE.Mesh(kept.geometry, kept.material);
    return [kept.over.mesh, kept.meshes[0]];
  };
  return { draw, cover, shaders, drop: scenes.drop };
};
