import * as THREE from "three/webgpu";
import { uni } from "../core/core";
import type { Light } from "../sky/light";
import { dresser, missing } from "./dress";
import { atMost, flight } from "./flight";
import { once } from "./pipe";
import { resting, type Inner, type Making } from "./rest";
import { blotches } from "./sets";
import { live } from "./shapes";
import { air, moodOf, sky } from "./sky";
import { standIn } from "./standin";
import { whole } from "./whole";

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
  SLOWEST = 10_000,
  PARTS = "ao traa bloom";
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({ canvas, alpha: false, antialias: false, powerPreference: "high-performance" }),
    parts = new Set((new URLSearchParams(location.search).get("gpu") || PARTS).split(/[ ,]/));
  canvas.getContext("webgpu");
  await real.init();
  if (!("isWebGPUBackend" in real.backend)) throw new Error("this browser has no WebGPU");
  const { device } = real.backend as unknown as { device: GPUDevice },
    { queue } = device,
    pictures = flight(DEEP, PATIENCE),
    renderer = standIn(real as THREE.WebGPURenderer);
  void device.lost.then(({ reason, message }) => {
    if (reason === "destroyed") return;
    reportError(new Error(`graphics lost: ${message}`));
    canvas.dispatchEvent(new Event("webglcontextlost"));
  });
  let own: (ReturnType<typeof once> & { scene: THREE.Scene; camera: THREE.Camera }) | null = null,
    busy = false,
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
  const drawing = (scene: THREE.Scene, camera: THREE.Camera) => {
    if (own?.scene === scene && own.camera === camera) return own;
    own?.line.dispose();
    own = { scene, camera, ...once(real, scene, camera as THREE.PerspectiveCamera, parts, THREE.AgXToneMapping) };
    return own;
  };
  const paint = (scene: THREE.Scene, camera: THREE.Camera): void => {
    const { overrideMaterial, background } = scene,
      { mask } = camera.layers,
      { line } = drawing(scene, camera);
    whole(
      real,
      () => {
        line.render();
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
  const ready = (scene: THREE.Scene, camera: THREE.Camera): void => {
    const { mask } = camera.layers;
    made = 0;
    from = performance.now();
    shade(scene);
    camera.layers.enableAll();
    try {
      paint(scene, camera);
    } finally {
      camera.layers.mask = mask;
    }
    busy = true;
    void atMost(Promise.allSettled(coming), SLOWEST)
      .then(() => atMost(queue.onSubmittedWorkDone(), SLOWEST))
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
    renderer,
    sky: heaven,
    shaders: (scene: THREE.Scene, camera: THREE.Camera) => {
      if (!busy && !settled && performance.now() - from > AGAIN) ready(scene, camera);
      return { name: "shaders", all: 1, done: Number(settled) };
    },
    look: (light: () => Light, sun: THREE.DirectionalLight) => ({
      render: (scene: THREE.Scene, camera: THREE.Camera, _now: number, longer = 1): void => {
        if (busy || pictures.full()) return;
        if (renderer.shadowMap.needsUpdate || late) sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = late = false;
        live.time.value = uni.uT.value;
        live.season.value.copy(uni.uSeason.value);
        real.toneMappingExposure = moodOf(light()).exposure * longer;
        paint(scene, camera);
        pictures.send(queue.onSubmittedWorkDone());
      },
    }),
  };
};
