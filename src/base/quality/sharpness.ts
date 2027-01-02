import * as THREE from "three";
import { ease } from "../core/accessibility-settings.ts";
import { note, see } from "../core/ui-store.ts";
import { begin, draws, initial, judge } from "../drawing/resolution-steps.ts";
import { hides } from "./full-screen-map.ts";
import { measuring } from "./measure.ts";
import { detailChoice, detailLevel, fell, phone, quality, watching } from "./settings.ts";

const STEADY = 6;

export const sharpening = ({
  renderer,
  camera,
  scene,
  still,
  beat,
  fair,
  tiles,
}: {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  still: boolean;
  beat: { rate: () => number; held: () => boolean };
  fair: (fps: number, rate: number, held: boolean) => number;
  tiles: () => number;
}) => {
  const { most, low: least } = initial(innerWidth, innerHeight, devicePixelRatio, phone, fell),
    FLAT = new THREE.MeshBasicMaterial({ color: 0x8899aa });
  let eyes = begin(most, least);
  const pixels = (): number =>
    detailChoice() === "automatic"
      ? phone
        ? eyes.now
        : Math.min(eyes.now, quality().pixels)
      : Math.min(most, quality().pixels);
  let sharp = pixels(),
    halved = false,
    tiny = false,
    lifted = Infinity;
  renderer.setPixelRatio(sharp);
  draws(innerHeight, sharp);
  const meter = measuring({
    choice: detailChoice,
    still,
    beat,
    fair,
    judged: (fps, seconds) => {
      watching(fps, seconds);
      eyes = judge(eyes, fps, seconds, most, least);
    },
    offer: () => {
      note(
        {
          symbol: "",
          says: "The game is running slowly. Lower the detail?",
          accept: () => ease.set({ detail: "automatic" }),
        },
        15_000,
      );
    },
    tell: (fps) => {
      Object.assign(document.body.dataset, {
        fps: fps.toFixed(0),
        detail: detailLevel(),
        tiles: tiles(),
        calls: renderer.info.render.calls,
        tris: renderer.info.render.triangles,
        shapes: renderer.info.memory.geometries,
        pictures: renderer.info.memory.textures,
      });
    },
  });
  document.addEventListener("visibilitychange", meter.reset);
  return {
    scale: (): number => sharp,
    rest: meter.reset,
    opened: (clock: number): void => {
      lifted = clock;
      meter.reset();
    },
    covered: (): void => {
      lifted = Infinity;
    },
    probed: (half: boolean, little: boolean, flat: boolean): void => {
      if (half !== halved) {
        halved = !halved;
        renderer.setPixelRatio(halved ? sharp / 2 : sharp);
      }
      if (little !== tiny) {
        tiny = !tiny;
        renderer.setPixelRatio(tiny ? sharp / 12 : sharp);
      }
      scene.overrideMaterial = flat ? FLAT : null;
    },
    fit: (): void => {
      if (camera.aspect === innerWidth / innerHeight) return;
      renderer.setSize(innerWidth, innerHeight);
      draws(innerHeight, sharp);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    },
    measure: (raw: number, clock: number): void => {
      meter.frame(
        raw,
        !document.hidden &&
          !see("sizing") &&
          see("sheet") === "none" &&
          !see("wheel") &&
          !hides(phone, see("map")) &&
          clock - lifted > STEADY,
      );
      const next = pixels();
      if (next !== sharp) {
        sharp = next;
        draws(innerHeight, sharp);
        renderer.setPixelRatio(halved ? sharp / 2 : sharp);
      }
    },
  };
};
