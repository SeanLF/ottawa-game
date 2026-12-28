import { census } from "./census.ts";
import { drawsInto } from "../draw/blocks/offscreen.ts";
import * as THREE from "three/webgpu";
import { pass } from "three/tsl";
import type { CityView, Picture, RoomView } from "../contracts/picture";
import { uni } from "../core/core";
import { now } from "../draw/blocks/now.ts";
import type { Light } from "../sky/light";
import { dresser, missing } from "./dress";
import { atMost, flight } from "./flight";
import { ClusteredLighting } from "three/addons/lighting/ClusteredLighting.js";
import { compose, doorways, once, RoomPass } from "./pipe";
import { retiring } from "./retire";
import { gone, resting, type Inner, type Making } from "./rest";
import { owned } from "./scene-pipes";
import { blotches } from "./sets";
import { live } from "./shapes";
import { air, moodOf, sky } from "./sky";
import { standIn } from "./standin";
import { whole } from "./whole";
import { oldHere } from "./years";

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
  LAMPS = 288,
  TELLS = 8000,
  AGAIN = 400,
  KEPT = 60,
  PATIENCE = 1000,
  SLOWEST = 10_000;
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({ canvas, alpha: false, antialias: false, powerPreference: "high-performance" });
  real.lighting = new ClusteredLighting(LAMPS, 32, 24, 48);
  await real.init();
  const device = (real.backend as unknown as { device?: GPUDevice }).device,
    queue = device?.queue,
    pictures = flight(DEEP, PATIENCE),
    renderer = standIn(real as THREE.WebGPURenderer),
    retired = retiring(KEPT);
  if (device) {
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
  void device?.lost.then(({ reason, message }) => {
    if (reason === "destroyed") return;
    reportError(new Error(`graphics lost: ${message}`));
    canvas.dispatchEvent(new Event("webglcontextlost"));
  });
  const streets = owned<THREE.Scene, ReturnType<typeof once>>(),
    rooms = owned<THREE.Scene, ReturnType<typeof compose>>(),
    roomPasses = owned<THREE.Scene, RoomPass>(),
    roomPass = (room: RoomView<THREE.Scene, THREE.PerspectiveCamera>): RoomPass =>
      roomPasses.get(room.scene, () => new RoomPass(room)),
    portals = doorways(roomPass),
    windowPasses = owned<THREE.Scene, THREE.PassNode>(),
    warmed = new WeakSet<THREE.Scene>(),
    pairs = owned<THREE.Scene, ReturnType<typeof compose>>();
  const drop = (scene: THREE.Scene): void => {
    portals.drop(scene);
    rooms.drop(scene);
    pairs.drop(scene);
    roomPasses.drop(scene);
    streets.drop(scene);
    windowPasses.drop(scene);
    warmed.delete(scene);
  };
  let busy = false,
    settled = false,
    from = 0,
    made = 0,
    atOnce = false,
    late = false;
  const coming = new Set<Promise<unknown>>(),
    behind = (): void => {
      const { _nodes: nodes, _pipelines: line, _attributes: lists } = real as unknown as Inner,
        forget = lists.delete.bind(lists),
        make = line.getForRender.bind(line),
        quiet = resting(nodes),
        had = new WeakMap<object, unknown>();
      lists.delete = (list) => {
        gone(list);
        return forget(list);
      };
      line.getForRender = (object, promises = null) => {
        if (quiet(object)) {
          const kept = had.get(object);
          if (kept) return kept;
        }
        if (atOnce) return make(object, null);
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
    const kept = streets.get(scene, () => once(real, scene, camera, THREE.AgXToneMapping));
    kept.eye.copy(camera, false);
    return kept.line;
  };
  const windowPass = ({ scene, camera }: City): THREE.PassNode =>
    windowPasses.get(scene, () => pass(scene, camera, { samples: 0 }));
  const warm = (city: City, eye: () => THREE.PerspectiveCamera): void => {
    if (busy || warmed.has(city.scene)) return;
    warmed.add(city.scene);
    busy = true;
    const layer = windowPass(city);
    layer.camera = eye();
    layer.renderTarget.texture.type = real.getOutputBufferType();
    const target = real.getRenderTarget(),
      face = real.getActiveCubeFace(),
      mip = real.getActiveMipmapLevel(),
      mrt = real.getMRT(),
      context = real.contextNode;
    void layer
      .compileAsync(real)
      .catch(reportError)
      .finally(() => {
        real.setRenderTarget(target, face, mip);
        real.setMRT(mrt);
        real.contextNode = context;
        busy = false;
      });
  };
  const next: { size: readonly [number, number] | null; ratio: number | null } = { size: null, ratio: null },
    fit = (): void => {
      if (next.ratio !== null) real.setPixelRatio(next.ratio);
      if (next.size) real.setSize(...next.size);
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
          const draw = () => drawing(scene, camera).render();
          if (views[0].doorways?.length) portals.draw(views[0], real.toneMappingExposure, draw);
          else draw();
          return;
        }
        const layers = views as Exclude<Frame, readonly [City]>;
        const room = layers.length === 2 ? layers[1] : layers[0],
          cache = layers.length === 2 ? pairs : rooms,
          picture = cache.get(room.scene, () =>
            compose(real, roomPass(room), layers.length === 2 ? windowPass(layers[0]) : undefined),
          );
        picture.draw(layers, real.toneMappingExposure);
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
  drawsInto((target, scene, camera, clear) => {
    const was = real.getRenderTarget(),
      auto = real.autoClear,
      tone = real.getClearColor(new THREE.Color() as never),
      alpha = real.getClearAlpha();
    real.setRenderTarget(target as unknown as THREE.RenderTarget);
    real.setClearColor(0, 0);
    real.autoClear = clear;
    atOnce = true;
    try {
      real.render(scene, camera);
    } finally {
      atOnce = false;
    }
    real.setRenderTarget(was);
    real.setClearColor(tone, alpha);
    real.autoClear = auto;
  });
  real.dress = dresser({
    noise,
    land: null,
    night: air.night,
    snow: live.season.x,
    wet: live.fallen.x,
    ice: live.fallen.y,
    rain: live.fallen.z,
    old: oldHere,
  });
  behind();
  setTimeout(() => {
    console.info("not drawn on WebGPU:", JSON.stringify(missing()));
  }, TELLS);
  return {
    real,
    chip: device ? device.adapterInfo?.description || device.adapterInfo?.vendor || "WebGPU" : "WebGL 2",
    renderer,
    drop,
    sky: heaven,
    census: (scene: THREE.Scene) => census(scene, real.dress as never),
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
