import { viewportDepthTexture } from "three/tsl";
import * as THREE from "three/webgpu";
import { able } from "../../base/asset-loading/compressed-textures.ts";
import type { CityView, Picture, RoomView } from "../../base/contracts/picture.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { preparesRoomsWith } from "../../base/drawing/room-shaders.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { drawsInto } from "../../base/drawing/shader-nodes/offscreen-render.ts";
import { freshSnow } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { spare, still } from "../../base/quality/settings.ts";
import type { Light } from "../nature/sky/sun-light.ts";
import { cleared } from "../nature/winter/cleared-roads.ts";
import { census } from "./census.ts";
import { counted } from "./copies.ts";
import { DEPTH } from "./depth.ts";
import { goneFrom } from "./device-loss.ts";
import { unlessLeft } from "./dispose-abandoned.ts";
import { shownAt } from "./draw-count.ts";
import { oldHere } from "./era-blend.ts";
import { covering } from "./fullscreen-draws.ts";
import { atMost, flight } from "./in-flight-limit.ts";
import { LampLighting } from "./lamplight.ts";
import lights from "./lights.json" with { type: "json" };
import { dresser, missing } from "./material-assignment.ts";
import { alone } from "./overlay.ts";
import { inPortions } from "./pass-splitting.ts";
import { gone, type Inner, type Making, resting } from "./refresh-skipping.ts";
import { CityDrawing, drawsNow, type Insides, inOrder, recordsAgain } from "./render-bundles.ts";
import { doorways, once, RoomPass, TONE } from "./render-pipeline.ts";
import { owned } from "./resource-cache.ts";
import { whole } from "./restore-on-error.ts";
import { retiring } from "./retire.ts";
import { inTurn, together } from "./room-shaders.ts";
import most from "./shader-cache.json" with { type: "json" };
import { keepsShaders } from "./shader-cache.ts";
import { compilePassObjects } from "./shader-precompile.ts";
import { shadersOf } from "./shader-progress.ts";
import { casts } from "./shadow-geometry.ts";
import { air, moodOf, sky } from "./sky.ts";
import { standIn } from "./standin.ts";
import { blotches } from "./texture-sets.ts";
import { tellsUploads } from "./uploaded.ts";
import { live } from "./vertex-animation.ts";

type Frame = Picture<THREE.Scene, THREE.PerspectiveCamera>;
type City = CityView<THREE.Scene, THREE.PerspectiveCamera>;
type Draw = Parameters<THREE.WebGPURenderer["renderObject"]>;
type Ordered = (
  opaque: { material: THREE.Material }[],
  camera: THREE.Camera,
  scene: THREE.Scene,
  lights: unknown,
  pass?: string,
) => void;
class Renderer extends THREE.WebGPURenderer {
  declare deferShaderBuilds: boolean;
  declare _shaderBuildQueue: ReadonlyMap<unknown, unknown>;
  declare _pipelines: { isReady: (object: unknown) => boolean };
  declare _renderBundles: (bundles: object[], scene: THREE.Scene, lights: unknown) => void;
  declare _renderObjects: Ordered;
  declare _currentRenderContext: object;
  declare _bindings: Insides["_bindings"];
  declare backend: THREE.WebGPURenderer["backend"] & Insides["backend"] & { device?: GPUDevice };
  dress: ReturnType<typeof dresser> | null = null;
  playing = false;
  override renderObject(...[object, scene, camera, geometry, material, ...rest]: Draw): void {
    const casting = scene.overrideMaterial !== null,
      mine = this.dress ? this.dress(material, object, casting) : (material as THREE.NodeMaterial);
    if (!mine || !geometry.getAttribute("position")) return;
    this.deferShaderBuilds = this.playing && !covering({ object, material: mine });
    casts(object, geometry, casting, (shape) => {
      counted(shape, () => {
        super.renderObject(object, scene, camera, shape, mine, ...rest);
      });
    });
  }
}
const { _renderObjects: objects, _renderBundles: bundles } = Renderer.prototype;
Object.assign(Renderer.prototype, {
  _renderBundles(this: Renderer, ...args: Parameters<Renderer["_renderBundles"]>): void {
    bundles.apply(this, args);
    drawsNow(this.backend.get(this._currentRenderContext));
  },
  _renderObjects(this: Renderer, ...[opaque, camera, scene, lights, pass]: Parameters<Ordered>): void {
    inOrder(
      opaque,
      (some) => {
        objects.call(this, some, camera, scene, lights, pass);
      },
      (some) => {
        this._renderBundles(some, scene, lights);
      },
    );
  },
});
const DEEP = 2,
  STEADY = 8,
  TELLS = 8000,
  AGAIN = 400,
  KEPT = 60,
  PATIENCE = 1000,
  SLOWEST = 10_000;
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
    ...DEPTH,
  });
  real.lighting = new LampLighting(lights.most);
  if (new URLSearchParams(location.search).has("inspect")) {
    const { Inspector } = await import("three/addons/inspector/Inspector.js");
    real.inspector = new Inspector();
    Object.assign(window, { inspector: real.inspector });
  }
  await real.init();
  const { CityMeshlets } = still() === "meshlets" ? await import("./meshlets.ts") : { CityMeshlets: null };
  real.drawingPipeline = CityMeshlets
    ? new CityMeshlets((m, o, casting) => real.dress?.(m, o, casting) ?? null)
    : new CityDrawing();
  recordsAgain(real);
  Object.assign((viewportDepthTexture() as unknown as { defaultFramebuffer: THREE.DepthTexture }).defaultFramebuffer, {
    type: THREE.FloatType,
  });
  const device = real.backend.device,
    queue = device?.queue,
    pictures = flight(DEEP, PATIENCE),
    renderer = standIn(real as THREE.WebGPURenderer),
    retired = retiring(KEPT);
  able.reads = renderer.extensions.has("WEBGL_compressed_texture_astc");
  able.packs = spare && able.reads;
  able.basis = able.reads || real.hasFeature("texture-compression-etc2") || real.hasFeature("texture-compression-bc");
  if (device) {
    if (spare) inPortions(device);
    tellsUploads(real.info);
    const make = device.createTexture.bind(device);
    device.createTexture = (how) => {
      const texture = make(how),
        end = texture.destroy.bind(texture);
      texture.destroy = () => {
        retired.later(end);
        return undefined;
      };
      return texture;
    };
  }
  const lost = new Promise<void>((tells) => {
    canvas.addEventListener("webglcontextlost", () => tells());
    if (device)
      void goneFrom(device).then((message) => {
        reportError(new Error(`graphics lost: ${message}`));
        tells();
      });
  });
  const streets = owned<THREE.Scene, ReturnType<typeof once>>(),
    roomPasses = owned<THREE.Scene, RoomPass>(),
    roomPass = (room: RoomView<THREE.Scene, THREE.PerspectiveCamera>): RoomPass =>
      roomPasses.get(room.scene, () => new RoomPass(room)),
    portals = doorways(roomPass),
    dropped = new WeakSet<THREE.Scene>(),
    preparing = inTurn();
  const drop = (scene: THREE.Scene): void => {
    dropped.add(scene);
    preparing.after(() => {
      portals.drop(scene);
      roomPasses.drop(scene);
      streets.drop(scene);
      real.lighting.getNode(scene).dispose();
    });
  };
  const pipelines = real._pipelines,
    asks = pipelines.isReady.bind(pipelines);
  pipelines.isReady = (object) => {
    const yes = asks(object);
    if (!yes) unmade += 1;
    return yes;
  };
  let steady = 0,
    unmade = 0,
    busy = false,
    settled = false,
    from = 0,
    made = 0,
    atOnce = false,
    late = false;
  const built = { asked: 0, done: 0, earlier: 0 };
  const coming = new Set<Promise<unknown>>();
  const behind = (): void => {
      const { _nodes: nodes, _pipelines: line, _attributes: lists } = real as unknown as Inner,
        forget = lists.delete.bind(lists),
        make = keepsShaders(line.getForRender.bind(line), nodes.nodeBuilderCache, most),
        quiet = resting(nodes),
        had = new WeakMap<object, ReturnType<typeof make>>();
      lists.delete = (list) => {
        gone(list);
        return forget(list);
      };
      line.getForRender = (object, promises = null) => {
        if (quiet(object)) {
          const kept = had.get(object);
          if (kept) return kept;
        }
        if (atOnce || (real.playing && covering(object))) return make(object, null);
        const list: Making = promises ?? [],
          got = make(object, list);
        if (!promises)
          for (const one of list) {
            made += 1;
            built.asked += 1;
            coming.add(one);
            void one.finally(() => {
              built.done += 1;
              coming.delete(one);
              if (!coming.size) late = true;
            });
          }
        had.set(object, got);
        return got;
      };
    },
    shade = (scene: THREE.Scene): void => {
      for (const o of scene.children) if (o instanceof THREE.DirectionalLight) o.shadow.needsUpdate = true;
    };
  let share = 1;
  const drawing = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    const { eye, drawAt, line } = streets.get(scene, () => once(real, scene, camera, TONE));
    eye.copy(camera, false);
    eye.coordinateSystem = real.coordinateSystem;
    Object.assign(eye, { _reversedDepth: real.reversedDepthBuffer });
    eye.updateProjectionMatrix();
    drawAt(share);
    return { lens: { eye, share, exposure: real.toneMappingExposure }, draw: () => line.render() };
  };
  const next: { size: readonly [number, number] | null; ratio: number | null } = { size: null, ratio: null },
    fit = (): void => {
      if (next.ratio !== null) {
        const shown = shownAt(
          next.ratio,
          innerWidth * innerHeight,
          devicePixelRatio,
          matchMedia("(pointer: fine)").matches,
        );
        share = next.ratio / shown;
        real.setPixelRatio(shown);
      }
      if (next.size) real.setSize(...next.size, false);
      next.size = next.ratio = null;
    };
  Object.assign(renderer, {
    setSize: (wide: number, high: number) => {
      next.size = [wide, high];
    },
    setPixelRatio: (ratio: number) => {
      next.ratio = ratio;
    },
  });
  let street: City | null = null,
    nowhere: THREE.Scene | null = null;
  const outdoors = (city: City): void => {
      const empty = nowhere;
      nowhere = null;
      if (empty) drop(empty);
      street = city;
    },
    blank = (camera: THREE.PerspectiveCamera): City => {
      nowhere = new THREE.Scene();
      return { kind: "city", scene: nowhere, camera };
    };
  preparesRoomsWith((scene, camera, meshes) => {
    const room = { kind: "room" as const, scene, camera: camera as THREE.PerspectiveCamera };
    const left = (): boolean => dropped.has(scene);
    const build = (pass: THREE.PassNode, home: THREE.Scene, eye: THREE.Camera, parts: THREE.Mesh[]) =>
      unlessLeft(compilePassObjects(real, pass, home, eye, parts), parts, left);
    return preparing.next(async () => {
      if (left()) return;
      await together(
        () => build(roomPass(room), scene, camera, meshes),
        async () => {
          if (!street) return;
          const { scene: outside, camera: eye } = street;
          const { pass } = streets.get(outside, () => once(real, outside, eye, TONE));
          await build(pass, outside, eye, portals.shaders(room));
        },
      );
    });
  });
  const paint = (views: Frame): void => {
    fit();
    retired.next();
    const [{ scene, camera }] = views,
      { overrideMaterial, background } = scene,
      { mask } = camera.layers;
    whole(
      real,
      () => {
        if (views.length === 1 && views[0].kind === "city") {
          const { lens, draw } = drawing(scene, camera);
          outdoors(views[0]);
          if (views[0].doorways?.length) portals.draw(views[0], lens, draw);
          else draw();
          return;
        }
        const layers = views as Exclude<Frame, readonly [City]>,
          room = layers.length === 2 ? layers[1] : layers[0];
        if (layers.length === 2) outdoors(layers[0]);
        const { scene: outside } = (street ??= blank(camera));
        const { lens, draw: show } = drawing(outside, camera),
          draw = (): void => {
            portals.cover(outside, room, lens, show);
          };
        if (layers.length === 2) draw();
        else alone(outside, draw);
      },
      (error) => {
        sessionStorage.setItem(
          "slip",
          error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error),
        );
        Object.assign(scene, { overrideMaterial, background });
        camera.layers.mask = mask;
      },
    );
  };
  const ready = (scene: THREE.Scene, camera: THREE.PerspectiveCamera): void => {
    const { mask } = camera.layers;
    made = 0;
    from = performance.now();
    shade(scene);
    camera.layers.enableAll();
    try {
      paint([{ kind: "city", scene, camera }]);
    } finally {
      camera.layers.mask = mask;
    }
    busy = true;
    void Promise.allSettled(coming)
      .then(() => atMost(queue?.onSubmittedWorkDone() ?? Promise.resolve(), SLOWEST))
      .then(() => {
        settled = made === 0;
        busy = false;
        from = performance.now();
      });
  };
  Object.assign(real.shadowMap, { enabled: true, type: THREE.PCFShadowMap });
  const noise = blotches(real),
    heaven = sky(real, noise);
  drawsInto((target, scene, camera, clear, layer) => {
    const was = real.getRenderTarget(),
      auto = real.autoClear,
      playing = real.playing,
      tone = real.getClearColor(new THREE.Color() as never),
      alpha = real.getClearAlpha();
    real.setRenderTarget(target as unknown as THREE.RenderTarget, layer);
    real.setClearColor(0, 0);
    real.autoClear = clear;
    atOnce = true;
    real.playing = false;
    try {
      real.render(scene, camera);
    } finally {
      atOnce = false;
      real.playing = playing;
    }
    real.setRenderTarget(was);
    real.setClearColor(tone, alpha);
    real.autoClear = auto;
  });
  real.dress = dresser({
    noise,
    land: null,
    night: air.night,
    snow: freshSnow(live.season.x),
    wet: live.fallen.x,
    ice: live.fallen.y,
    rain: live.fallen.z,
    old: oldHere,
    cleared,
  });
  behind();
  setTimeout(() => {
    console.info("not drawn on WebGPU:", JSON.stringify(missing()));
  }, TELLS);
  return {
    real,
    lost,
    chip: device ? device.adapterInfo?.description || device.adapterInfo?.vendor || "WebGPU" : "WebGL 2",
    renderer,
    drop,
    arrives: (): void => {
      steady = 0;
    },
    drawn: (): boolean => steady >= STEADY,
    sky: heaven,
    census: (scene: THREE.Scene) => census(scene, real.dress as never),
    shaders: (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
      if (!busy && !settled && performance.now() - from > AGAIN) ready(scene, camera);
      return shadersOf(built, settled);
    },
    look: (light: () => Light, sun: THREE.DirectionalLight) => ({
      draw: (views: Frame, longer = 1, inGame = false): void => {
        if ((busy && !inGame) || pictures.full()) return;
        if (inGame) built.earlier = built.done;
        if (renderer.shadowMap.needsUpdate || late) sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = late = false;
        live.time.value = uni.uT.value;
        now.time.value = uni.uT.value;
        now.night.value = uni.uNight.value;
        now.snow.value = uni.uSeason.value.x;
        real.toneMappingExposure = moodOf(light()).exposure * longer;
        real.playing = inGame;
        try {
          unmade = 0;
          paint(views);
          steady = real._shaderBuildQueue.size || unmade ? 0 : steady + 1;
        } finally {
          real.playing = false;
        }
        if (queue) pictures.send(queue.onSubmittedWorkDone());
      },
    }),
  };
};
