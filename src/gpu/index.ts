import * as THREE from "three/webgpu";
import { uni } from "../core/core";
import type { Light } from "../sky/light";
import { dresser, missing } from "./dress";
import { once, pipe } from "./pipe";
import { blotches } from "./sets";
import { live } from "./shapes";
import { air, moodOf, sky } from "./sky";
import { standIn } from "./standin";

type Draw = Parameters<THREE.WebGPURenderer["renderObject"]>;
class Renderer extends THREE.WebGPURenderer {
  dress: ReturnType<typeof dresser> | null = null;
  override renderObject(...[object, scene, camera, geometry, material, ...rest]: Draw): void {
    const mine = this.dress ? this.dress(material, object) : (material as THREE.NodeMaterial);
    if (mine && geometry.getAttribute("position")) super.renderObject(object, scene, camera, geometry, mine, ...rest);
  }
}
const DEEP = 2,
  TELLS = 8000,
  PARTS = "ao traa bloom";
export const begin = async (canvas: HTMLCanvasElement) => {
  const real = new Renderer({ canvas, antialias: false, powerPreference: "high-performance" }),
    parts = new Set((new URLSearchParams(location.search).get("gpu") || PARTS).split(/[ ,]/));
  canvas.getContext("webgpu");
  await real.init();
  if (!("isWebGPUBackend" in real.backend)) throw new Error("this browser has no WebGPU");
  const { queue } = (real.backend as unknown as { device: GPUDevice }).device,
    renderer = standIn(real as THREE.WebGPURenderer);
  let waiting = 0,
    line: { scene: THREE.Scene; camera: THREE.Camera; pipe: THREE.RenderPipeline } | null = null;
  Object.assign(real.shadowMap, { enabled: true, type: THREE.PCFShadowMap });
  const heaven = sky(real),
    noise = blotches(real);
  real.dress = dresser({ noise, land: null, night: air.night });
  setTimeout(() => {
    console.info("not drawn on WebGPU:", JSON.stringify(missing()));
  }, TELLS);
  return {
    real,
    renderer,
    sky: heaven,
    look: (light: () => Light, sun: THREE.DirectionalLight) => ({
      render: (scene: THREE.Scene, camera: THREE.Camera, _now: number, longer = 1): void => {
        if (waiting >= DEEP) return;
        if (renderer.shadowMap.needsUpdate) sun.shadow.needsUpdate = true;
        renderer.shadowMap.needsUpdate = false;
        live.time.value = uni.uT.value;
        live.season.value.copy(uni.uSeason.value);
        real.toneMappingExposure = moodOf(light()).exposure * longer;
        if (line?.scene !== scene || line.camera !== camera) {
          line?.pipe.dispose();
          line = {
            scene,
            camera,
            pipe: (parts.has("twice") ? pipe : once)(
              real,
              scene,
              camera as THREE.PerspectiveCamera,
              parts,
              THREE.AgXToneMapping,
            ),
          };
        }
        line.pipe.render();
        waiting += 1;
        void queue.onSubmittedWorkDone().then(() => {
          waiting -= 1;
        });
      },
    }),
  };
};
