import * as THREE from "three/webgpu";
import { pass } from "three/tsl";
import type { CityView, Picture } from "../contracts/picture";
import { uni } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import type { Light } from "../sky/light";
import { dresser, missing } from "./dress";
import { atMost, flight } from "./flight";
import { compose, doorways, once } from "./pipe";
import { resting, type Inner, type Making } from "./rest";
import { blotches } from "./sets";
import { live } from "./shapes";
import { air, moodOf, sky } from "./sky";
import { standIn } from "./standin";
import { whole } from "./whole";

type Frame = Picture<THREE.Scene, THREE.PerspectiveCamera>;
type City = CityView<THREE.Scene, THREE.PerspectiveCamera>;
type Draw = Parameters<THREE.WebGPURenderer["renderObject"]>;
class Renderer extends THREE.WebGPURenderer {
  dress: ReturnType<typeof dresser> | null = null;
  override renderObject(...[object, scene, camera, geometry, material, ...rest]: Draw): void {
    const mine = this.dress
      ? this.dress(material, object, scene.overrideMaterial !== null)
      : (material as THREE.NodeMaterial);
    if (mine && geometry.getAttribute("position")) super.renderObject(object, scene, camera, geometry, mine, ...rest);
  }
}
const DEEP = 2,
  TELLS = 8000,
  AGAIN = 400,
  PATIENCE = 1000,
  SLOWEST = 10_000;
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({ canvas, alpha: false, antialias: false, powerPreference: "high-performance" });
  await real.init();
  const device = (real.backend as unknown as { device?: GPUDevice }).device,
    queue = device?.queue,
    pictures = flight(DEEP, PATIENCE),
    renderer = standIn(real as THREE.WebGPURenderer);
  void device?.lost.then(({ reason, message }) => {
    if (reason === "destroyed") return;
    reportError(new Error(`graphics lost: ${message}`));
    canvas.dispatchEvent(new Event("webglcontextlost"));
  });
  const streets = new WeakMap<THREE.Scene, ReturnType<typeof once>>(),
    rooms = new WeakMap<THREE.Scene, ReturnType<typeof compose>>(),
    portals = doorways(),
    windowPasses = new WeakMap<THREE.Scene, THREE.PassNode>(),
    warmed = new WeakSet<THREE.Scene>(),
    pairs = new WeakMap<THREE.Scene, WeakMap<THREE.Scene, ReturnType<typeof compose>>>();
  let busy = false,
    settled = false,
    from = 0,
    made = 0,
    late = false;
  const coming = new Set<Promise<unknown>>(),
    behind = (): void => {
      const { _nodes: nodes, _pipelines: line } = real as unknown as Inner,
        make = line.getForRender.bind(line),
        quiet = resting(nodes),
        had = new WeakMap<object, unknown>();
      line.getForRender = (object, promises = null) => {
        if (quiet(object)) {
          const kept = had.get(object);
          if (kept) return kept;
        }
        const list: Making = promises ?? [],
          got = make(object, list);
        if (!promises)
          for (const one of list) {
            made += 1;
            coming.add(one);
            void one.finally(() => {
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
  const drawing = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    let kept = streets.get(scene);
    if (!kept) {
      kept = once(real, scene, camera, THREE.AgXToneMapping);
      streets.set(scene, kept);
    }
    kept.eye.copy(camera, false);
    return kept.line;
  };
  const windowPass = ({ scene, camera }: City): THREE.PassNode => {
    let kept = windowPasses.get(scene);
    if (!kept) {
      kept = pass(scene, camera, { samples: 0 });
      windowPasses.set(scene, kept);
    }
    return kept;
  };
  const warm = (city: City, eye: () => THREE.PerspectiveCamera): void => {
    if (busy || warmed.has(city.scene)) return;
    warmed.add(city.scene);
    busy = true;
    const layer = windowPass(city);
    layer.camera = eye();
    layer.renderTarget.texture.type = real.getOutputBufferType();
    void layer
      .compileAsync(real)
      .catch(reportError)
      .finally(() => {
        busy = false;
      });
  };
  const paint = (views: Frame): void => {
    const [{ scene, camera }] = views,
      { overrideMaterial, background } = scene,
      { mask } = camera.layers;
    whole(
      real,
      () => {
        if (views.length === 1 && views[0].kind === "city") {
          const draw = () => drawing(scene, camera).render();
          if (views[0].doorways?.length) portals(views[0], real.toneMappingExposure, draw);
          else draw();
          return;
        }
        const layers = views as Exclude<Frame, readonly [City]>;
        let cache = rooms;
        if (layers.length === 2) {
          cache = pairs.get(scene) ?? new WeakMap();
          pairs.set(scene, cache);
        }
        const room = layers.at(-1)?.scene ?? scene;
        let draw = cache.get(room);
        if (!draw) {
          draw = compose(real, layers, layers.length === 2 ? windowPass(layers[0]) : undefined);
          cache.set(room, draw);
        }
        draw(layers, real.toneMappingExposure);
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
    void atMost(Promise.allSettled(coming), SLOWEST)
      .then(() => atMost(queue?.onSubmittedWorkDone() ?? Promise.resolve(), SLOWEST))
      .then(() => {
        settled = made === 0;
        busy = false;
        from = performance.now();
      });
  };
  Object.assign(real.shadowMap, { enabled: true, type: THREE.PCFShadowMap });
  const heaven = sky(real),
    noise = blotches(real);
  real.dress = dresser({ noise, land: null, night: air.night });
  behind();
  setTimeout(() => {
    console.info("not drawn on WebGPU:", JSON.stringify(missing()));
  }, TELLS);
  return {
    real,
    chip: device ? device.adapterInfo?.description || device.adapterInfo?.vendor || "WebGPU" : "WebGL 2",
    renderer,
    sky: heaven,
    warm,
    shaders: (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
      if (!busy && !settled && performance.now() - from > AGAIN) ready(scene, camera);
      return { name: "shaders", all: 1, done: Number(settled) };
    },
    look: (light: () => Light, sun: THREE.DirectionalLight) => ({
      draw: (views: Frame, longer = 1): void => {
        if (busy || pictures.full()) return;
        if (renderer.shadowMap.needsUpdate || late) sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = late = false;
        live.time.value = uni.uT.value;
        now.time.value = uni.uT.value;
        now.night.value = uni.uNight.value;
        now.snow.value = uni.uSeason.value.x;
        real.toneMappingExposure = moodOf(light()).exposure * longer;
        paint(views);
        if (queue) pictures.send(queue.onSubmittedWorkDone());
      },
    }),
  };
};
