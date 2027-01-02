import * as THREE from "three/webgpu";
import { wrap } from "../../base/core/angle-wrap.ts";
import { onChip, uni } from "../../base/core/runtime-globals.ts";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import type { Met } from "../../life/people/mood.ts";
import { MINE } from "../../life/people/player-model.ts";
import { mirror } from "../../place/rendering/mirror.ts";
import { nodesOf } from "../../place/rendering/standin.ts";
import { caped } from "../flying/cape-wearing.ts";
import { type Act, figure, HEAD } from "../player/figure.ts";
import { MOVES } from "../player/gait.ts";

const views = {
  all: { tall: 2.02, floor: 0.93 },
  bust: { tall: 0.94, head: -0.27 },
  head: { tall: 0.54, head: -0.06 },
} as const;
export type Sight = keyof typeof views;
const LENS = 20,
  SHARP = 2,
  MOST = 1400,
  EASE = 9,
  SPOT = 0.44,
  TURNED = 0.42,
  NONE = new THREE.Color(0),
  AT_REST = { x: 0, y: 0 };
const viewer = (turned: number): Met => ({ far: 2, aside: -wrap(turned), up: 0 });
const spot = (): THREE.Mesh => {
  const g = new THREE.CircleGeometry(SPOT, 40),
    n = g.getAttribute("position").count;
  g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      Array.from({ length: n * 4 }, (_, k) => (k === 3 ? 0.34 : 0)),
      4,
    ),
  );
  const m = new THREE.Mesh(
    g.rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  m.position.y = 0.002;
  return m;
};
const build = async () => {
  const { bones, frames, acts } = await fetch(`/models/folk/${MOVES}.json`).then((r) => {
    if (!r.ok) throw new Error(`${MOVES}.json ${r.status}`);
    return r.json() as Promise<{ bones: number; frames: number; acts: { stand: Act } }>;
  });
  const him = await figure(MINE.body, bones, frames, MOVES, false, true, true),
    scene = new THREE.Scene(),
    lamp = new THREE.DirectionalLight(0xfff0dc, 3.4);
  lamp.position.set(3, 8, 6);
  scene.add(him.whole, lamp, new THREE.HemisphereLight(0xf4f6ff, 0x8f857c, 3.2), spot());
  return { scene, him, stand: acts.stand, cloak: caped(scene, him) };
};
let made: ReturnType<typeof build> | null = null;
interface PortraitFrame {
  chip: THREE.WebGPURenderer;
  scene: THREE.Scene;
  eye: THREE.PerspectiveCamera;
  to: THREE.RenderTarget;
  was: THREE.Color;
  stood: THREE.Vector3;
  picture: ImageData;
  shown: () => void;
  setBusy: (next: boolean) => void;
  isGone: () => boolean;
}
const drawPortrait = ({ chip, scene, eye, to, was, stood, picture, shown, setBusy, isGone }: PortraitFrame): void => {
  const { width: w, height: h } = picture;
  const before = chip.getRenderTarget(),
    clear = chip.getClearAlpha(),
    face = chip.getActiveCubeFace(),
    mip = chip.getActiveMipmapLevel(),
    mrt = chip.getMRT(),
    exposure = chip.toneMappingExposure,
    auto = chip.autoClear,
    night = uni.uNight.value;
  chip.getClearColor(was);
  stood.copy(uni.uMe.value);
  uni.uMe.value.copy(eye.position);
  const stamp = now.night.value,
    seen = mirror.much.value;
  try {
    uni.uNight.value = now.night.value = mirror.much.value = 0;
    chip.setClearColor(NONE, 0);
    chip.autoClear = true;
    chip.toneMappingExposure = 1;
    chip.setMRT(null);
    chip.setRenderTarget(to);
    chip.render(scene, eye);
  } finally {
    chip.setRenderTarget(before, face, mip);
    chip.setMRT(mrt);
    chip.setClearColor(was, clear);
    chip.toneMappingExposure = exposure;
    chip.autoClear = auto;
    uni.uMe.value.copy(stood);
    uni.uNight.value = night;
    now.night.value = stamp;
    mirror.much.value = seen;
  }
  setBusy(true);
  chip
    .readRenderTargetPixelsAsync(to, 0, 0, w, h)
    .then(
      (pixels) => {
        if (isGone()) return;
        picture.data.set(pixels);
        shown();
      },
      (e: unknown) => {
        console.warn("no picture of him", String(e));
      },
    )
    .finally(() => {
      setBusy(false);
      if (isGone()) to.dispose();
    });
};
export const portrait = async (canvas: HTMLCanvasElement) => {
  const view = onChip(),
    chip = view && nodesOf(view),
    paper = canvas.getContext("2d");
  if (!chip || !paper) throw new Error("nothing to draw him with");
  made ??= build();
  made.catch(() => {
    made = null;
  });
  const { scene, him, stand, cloak } = await made,
    eye = new THREE.PerspectiveCamera(LENS, 1, 0.1, 30),
    to = new THREE.RenderTarget(1, 1, { samples: 4, colorSpace: THREE.SRGBColorSpace }),
    was = new THREE.Color(),
    stood = new THREE.Vector3(),
    head = new THREE.Vector3(),
    place = new THREE.Matrix4();
  let picture = new ImageData(1, 1),
    t = 0,
    angle = TURNED - 0.9,
    aim = TURNED,
    tall: number | null = null,
    high = 0,
    busy = false,
    gone = false;
  const setBusy = (next: boolean) => {
    busy = next;
  };
  const isGone = () => gone;
  const shown = (): void => {
    const all = picture.data,
      dots = new Uint32Array(all.buffer);
    for (let k = 0; k < dots.length; k += 1) {
      const a = dots[k] >>> 24;
      if (a === 0 || a === 255) continue;
      for (let q = k * 4; q < k * 4 + 3; q += 1) all[q] = (all[q] * 255) / a;
    }
    paper.putImageData(picture, 0, 0);
  };
  return {
    turn: (by: number): void => {
      aim += by;
    },
    step: (dt: number, sight: Sight): void => {
      const share = 1 - Math.exp(-EASE * dt),
        view = views[sight];
      t += dt;
      him.play(stand, t * stand[2]);
      const middle =
        "floor" in view ? view.floor : head.copy(him.skull).applyMatrix4(him.joint(HEAD, place)).y + view.head;
      angle += (aim - angle) * share;
      tall = tall === null ? view.tall : tall + (view.tall - tall) * share;
      high = high === 0 ? middle : high + (middle - high) * share;
      if (busy || gone || !canvas.clientWidth) return;
      const sharp = Math.min(devicePixelRatio, SHARP, MOST / canvas.clientHeight),
        w = Math.round(canvas.clientWidth * sharp),
        h = Math.round(canvas.clientHeight * sharp);
      if (canvas.width !== w || canvas.height !== h || picture.width !== w) {
        canvas.width = w;
        canvas.height = h;
        to.setSize(w, h);
        picture = new ImageData(w, h);
      }
      him.whole.rotation.y = angle;
      him.sees(viewer(angle));
      if (him.caped()) cloak.step(dt, AT_REST);
      else cloak.gone();
      eye.aspect = w / h;
      eye.position.set(0, high + 0.12, tall / 2 / Math.tan((LENS * Math.PI) / 360));
      eye.lookAt(0, high, 0);
      eye.updateProjectionMatrix();
      drawPortrait({ chip, scene, eye, to, was, stood, picture, shown, setBusy, isGone });
    },
    drop: (): void => {
      gone = true;
      if (!busy) to.dispose();
    },
  };
};
export type Portrait = Awaited<ReturnType<typeof portrait>>;
