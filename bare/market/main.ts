import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { fog, mix, positionLocal, uniform, vec3 } from "three/tsl";
import * as THREE from "three/webgpu";
import { lifts, me, sunWay, uni } from "../../src/base/core/runtime-globals.ts";
import { world as clock } from "../../src/base/core/world-settings.ts";
import { light } from "../../src/place/nature/sky/sun-light.ts";
import { lightsUp, scans, type World } from "../../src/place/rendering/city-materials.ts";
import { bounced, caught, hazy, hourOf, kept, sky, sunlight } from "../../src/place/rendering/light.ts";
import { mirror } from "../../src/place/rendering/mirror.ts";
import { pipe } from "../../src/place/rendering/render-pipeline.ts";
import { blotches, evenly, loaded } from "../../src/place/rendering/texture-sets.ts";
import { area } from "../area.ts";
import { dresser, piecesOf } from "../plain.ts";
import { crowd } from "./crowd.ts";
import { landOf, settle, stalls, type Town, things, town } from "./place.ts";
import { grown } from "./trees.ts";

const ask = new URLSearchParams(location.search),
  off = new Set((ask.get("no") ?? "gi").split(",")),
  on = new Set(
    ["ao", "gi", "traa", "bloom", "csm", "mirror", "probes", "trees", "people", "scans"].filter(
      (part) => !off.has(part),
    ),
  ),
  EYES = 1.7,
  PACE = 1.6,
  RUN = 6,
  WARM = 60,
  LOOP = 24;
const out = document.querySelector<HTMLElement>("#out")!,
  errors: string[] = [],
  say = (text: string): void => {
    out.textContent = text;
    out.hidden = !text;
  };
addEventListener("error", (e) => {
  errors.push(e.message);
  say(e.message);
});
addEventListener("unhandledrejection", (e) => {
  errors.push(String(e.reason?.stack ?? e.reason));
  say(String(e.reason));
});

const renderer = new THREE.WebGPURenderer({
  antialias: false,
  powerPreference: "high-performance",
});
document.body.prepend(renderer.domElement);
await renderer.init();
if (!("isWebGPUBackend" in renderer.backend)) throw new Error("This page needs WebGPU");
Object.assign(renderer, {
  extensions: {
    has: (name: string) => name === "WEBGL_compressed_texture_astc" && renderer.hasFeature("texture-compression-astc"),
  },
});
lifts(renderer as never);
renderer.setPixelRatio(Number(ask.get("dpr") ?? Math.min(devicePixelRatio, 1.5)));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const start = { x: me.x, y: me.y },
  { month, hour } = clock.get(),
  mood = hourOf(hour),
  look = me.look;
let built: Town | undefined;
say("loading blocks");
const stand = await area(false, say, start, (scene, blocks) => (built = town(scene as THREE.Scene, blocks)));
const aside = new Set(["nordic", "paving"]),
  old = stand.scene.children.filter((o) => aside.has(o.name));
old.forEach((o) => {
  o.visible = false;
});
const { pieces, left } = piecesOf(
  stand.scene,
  new Set(stand.scene.children.filter((o) => o instanceof THREE.Group && !o.userData.block)),
);
old.forEach((o) => {
  o.visible = true;
});

sunWay.set(...light(month, hour, 0).way);
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.12, 2600),
  heaven = sky(mood, sunWay),
  middle = new THREE.Vector3(start.x, stand.height(start.x, start.y), -start.y);
const world: World = {
  noise: blotches(renderer),
  land: landOf(stand.blocks),
  night: uniform(mood === "night" ? 1 : 0),
};
lightsUp({ noon: 1, evening: 0.7, night: 0.03 }[mood]);
const above = heaven.colour(positionLocal.normalize()),
  pale = mood === "noon" ? 0.28 : 0;
scene.backgroundNode = mix(above, vec3(evenly(above)), pale).mul(1 + pale * 1.6);
say("dressing");
scans.on = on.has("scans");
await settle(scene, stand, pieces, world);
const stuff = await things(scene, stand, world);
if (on.has("trees"))
  scene.add(
    ...(await grown(stand.blocks.values(), (x, y) => Math.hypot(x - start.x, y - start.y) < 90, dresser("gpu").fit)),
  );
if (on.has("people")) scene.add(...(await crowd(stand.height)));
scene.add(...(await stalls(stand.height, world)));
await loaded();
stand.settle();
const plain = sunlight(heaven.sun, sunWay, false);
plain.position.copy(middle).addScaledVector(sunWay, 300);
plain.target.position.copy(middle);
scene.add(plain, plain.target);
camera.position.copy(middle).add(new THREE.Vector3(0, EYES, 0));
const lap = performance.now(),
  AFAR = 500;
built?.houses.show(start.x, start.y, AFAR);
const probes = on.has("probes")
    ? await bounced(
        renderer,
        scene,
        middle,
        `${mood}-${Math.round(start.x)}-${Math.round(start.y)}`,
        ask.has("bake"),
        say,
      )
    : null,
  baked = Math.round(performance.now() - lap);
built?.houses.show(start.x, start.y, 0);
if (on.has("mirror")) mirror.map = caught(renderer, scene, middle);
let sun = plain;
if (on.has("csm")) {
  scene.remove(plain, plain.target);
  plain.dispose();
  sun = sunlight(heaven.sun, sunWay, true);
  scene.add(sun, sun.target);
}
scene.traverse((o) => {
  if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
});
scene.traverse((o) => {
  o.updateMatrixWorld();
  if (o !== sun && o !== sun.target) o.matrixAutoUpdate = false;
});
const { colour, much } = hazy(heaven.haze);
scene.fogNode = fog(colour, much);
renderer.toneMappingExposure = Number(ask.get("exposure") ?? heaven.exposure);
const TONES: Record<string, THREE.ToneMapping> = {
    agx: THREE.AgXToneMapping,
    neutral: THREE.NeutralToneMapping,
    aces: THREE.ACESFilmicToneMapping,
  },
  tone = TONES[ask.get("tone") ?? "agx"];
let line = pipe(renderer, scene, camera, on, tone);
const LIVE = new Set(["ao", "gi", "traa", "bloom"]),
  SWITCHES = {
    probes: "Bounced light (reloads)",
    scans: "Scanned walls (reloads)",
    csm: "Fine shadows (reloads)",
    ao: "Shade in corners",
    gi: "Extra bounce, slow",
    traa: "Smooth edges",
    bloom: "Bloom",
  };
const panel = document.createElement("fieldset");
panel.style.cssText =
  "position:fixed;top:8px;right:8px;border:0;padding:8px 12px;background:#000a;color:#fff;font:13px system-ui";
for (const [part, text] of Object.entries(SWITCHES)) {
  const label = document.createElement("label"),
    box = document.createElement("input");
  Object.assign(box, { type: "checkbox", checked: on.has(part) });
  label.style.display = "block";
  label.append(box, ` ${text}`);
  panel.append(label);
  box.addEventListener("change", () => {
    if (box.checked) {
      on.add(part);
      off.delete(part);
    } else {
      on.delete(part);
      off.add(part);
    }
    if (LIVE.has(part)) {
      line.dispose();
      line = pipe(renderer, scene, camera, on, tone);
      return;
    }
    ask.set("no", [...off].join());
    location.search = ask.toString();
  });
}
document.body.append(panel);

const held = new Set<string>(),
  lock = new PointerLockControls(camera, renderer.domElement);
renderer.domElement.addEventListener("click", () => {
  lock.lock();
});
addEventListener("keydown", (e) => {
  held.add(e.code);
});
addEventListener("keyup", (e) => {
  held.delete(e.code);
});
addEventListener("blur", () => {
  held.clear();
});
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const foot = (): void => {
  const { x, z } = camera.position;
  camera.position.y = stand.height(x, -z) + EYES;
  Object.assign(me, { x, y: -z });
  uni.uMe.value.set(x, -z, camera.position.y);
  built?.houses.show(x, -z, 0);
};
const face = (x: number, y: number, way: number, tilt = 0.06): void => {
  camera.position.set(x, 0, -y);
  foot();
  camera.lookAt(x + Math.cos(way), camera.position.y + tilt, -y - Math.sin(way));
  camera.updateMatrixWorld();
};
renderer.info.autoReset = false;
const draw = (): void => {
    renderer.info.reset();
    line.render();
  },
  done = (): Promise<void> => (renderer.backend as unknown as { device: GPUDevice }).device.queue.onSubmittedWorkDone(),
  frame = () => new Promise(requestAnimationFrame);
const show = async (x: number, y: number, way: number, tilt?: number): Promise<void> => {
  face(x, y, way, tilt);
  for (let k = 0; k < WARM; k += 1) {
    await frame();
    draw();
    await done();
  }
};
const middleOf = (list: number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1];
const measure = async (n = 300) => {
  const whole: number[] = [],
    tris: number[] = [],
    main: number[] = [];
  for (let k = -WARM; k < n; k += 1) {
    const turn = (k / n) * Math.PI * 2;
    face(start.x + Math.cos(turn) * LOOP * 0.5, start.y + Math.sin(turn) * LOOP * 0.5, turn + Math.PI / 2);
    await frame();
    const from = performance.now();
    draw();
    const handed = performance.now();
    await done();
    if (k >= 0) {
      whole.push(performance.now() - from);
      main.push(handed - from);
      tris.push(renderer.info.render.triangles);
    }
  }
  return {
    on: [...on].join(),
    median: +middleOf(whole).toFixed(2),
    worst: +Math.max(...whole).toFixed(2),
    main: +middleOf(main).toFixed(2),
    triangles: middleOf(tris),
  };
};
face(start.x, start.y, look);
for (let k = 0; k < 8; k += 1) {
  draw();
  await done();
}
let last = performance.now();
void renderer.setAnimationLoop((now) => {
  if (ask.has("hold")) return;
  const step = Math.min(0.1, (now - last) / 1000) * (held.has("ShiftLeft") ? RUN : PACE * 1.6);
  last = now;
  const ahead = Number(held.has("KeyW") || held.has("ArrowUp")) - Number(held.has("KeyS") || held.has("ArrowDown")),
    side = Number(held.has("KeyD") || held.has("ArrowRight")) - Number(held.has("KeyA") || held.has("ArrowLeft"));
  if (ahead) lock.moveForward(ahead * step);
  if (side) lock.moveRight(side * step);
  if (ahead || side) foot();
  draw();
});
say(ask.has("hold") ? "" : "Click to look round, WASD to walk");
setTimeout(() => {
  if (!errors.length) say("");
}, 6000);
Object.assign(window, {
  market: {
    errors,
    late: stand.late,
    stuff,
    left,
    keys: [...new Set(pieces.map((p) => p.key))],
    show,
    measure,
    sun,
    scene,
    renderer,
    ready: true,
    baked,
    probes,
    kept: () => kept(renderer, probes ?? []),
    loaded: Math.round(performance.now()),
  },
});
