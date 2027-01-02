import * as THREE from "three";
import { MeshletDrawingPipeline } from "three/addons/pipelines/MeshletDrawingPipeline.js";
import { GPUTimer, PMREMGenerator as NodePMREM, WebGPURenderer } from "three/webgpu";
import { lifts, me, sunWay, uni } from "../src/base/core/runtime-globals.ts";
import { world } from "../src/base/core/world-settings.ts";
import { held } from "../src/base/drawing/resolution-steps.ts";
import { sightOf } from "../src/place/ground/city-blocks/visibility-culling.ts";
import { fineTrees, forest, sprout } from "../src/place/nature/plants/plants.ts";
import { daylight } from "../src/place/nature/sky/daylight.ts";
import { shade } from "../src/place/nature/sky/shadows.ts";
import { light } from "../src/place/nature/sky/sun-light.ts";
import { area } from "./area.ts";
import { dressed, dresser, type Mode, piecesOf, woods } from "./plain.ts";
import { sky } from "./sky.ts";

const ask = new URLSearchParams(location.search),
  way = (ask.get("way") ?? "game") as Mode | "game",
  old = way === "game" || way === "gl",
  EYES = 1.7,
  FRAMES = 300,
  TICK = 1000 / 60,
  WARM = 40;
const ROUTE: readonly [x: number, y: number, lift: number][] = [
    [-255, 365, 0],
    [-222, 295, 0],
    [-150, 330, 3],
    [-82, 372, 8],
    [-105, 415, 5],
    [-175, 412, 1],
    [-245, 393, 0],
  ],
  AIM = new THREE.Vector3(-235, 95, -500);
const PLACES: Record<string, [x: number, y: number, lift: number, look: number, tilt: number]> = {
  lawn: [-160, 348, 0, 2.1, 0.12],
  air: [-60, 250, 45, 2.1, -0.1],
  street: [-150, 235, 0, 0.45, 0.04],
};
const out = document.querySelector<HTMLElement>("#out")!,
  errors: string[] = [],
  say = (text: string) => {
    out.textContent = text;
  };
addEventListener("error", (e) => {
  errors.push(e.message);
  say(e.message);
});
addEventListener("unhandledrejection", (e) => {
  errors.push(String(e.reason?.stack ?? e.reason));
  say(String(e.reason));
});

const old3 = old
    ? new THREE.WebGLRenderer({ antialias: true, stencil: way === "game", powerPreference: "high-performance" })
    : null,
  new3 = old ? null : new WebGPURenderer({ antialias: true, powerPreference: "high-performance" }),
  renderer = (old3 ?? new3)!;
document.body.prepend(renderer.domElement);
if (new3) {
  await new3.init();
  if (!("isWebGPUBackend" in new3.backend)) throw new Error("no WebGPU here");
  Object.assign(new3, {
    extensions: {
      has: (name: string) => name === "WEBGL_compressed_texture_astc" && new3.hasFeature("texture-compression-astc"),
    },
  });
}
lifts(renderer as THREE.WebGLRenderer);
const sharp = Number(ask.get("dpr") ?? held(innerWidth, innerHeight, devicePixelRatio).most);
renderer.setPixelRatio(sharp);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
if (old3) old3.shadowMap.autoUpdate = false;
const pipeline =
  way === "clusters"
    ? new MeshletDrawingPipeline({
        occlusionCulling: !ask.has("open"),
        lodThreshold: Number(ask.get("lod") ?? 1),
        shadowLodThreshold: Number(ask.get("lod") ?? 1),
      })
    : null;
if (pipeline && new3) new3.drawingPipeline = pipeline;

say("loading blocks");
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.12, 2600),
  stand = await area(false, say),
  models = new Set(stand.scene.children.filter((o) => o instanceof THREE.Group && !o.userData.block)),
  { pieces, left, kept } = piecesOf(stand.scene, models);
const groves = [...stand.blocks.values()].map((b) => b.grove),
  route = new THREE.CatmullRomCurve3(
    ROUTE.map(([x, y, lift]) => new THREE.Vector3(x, stand.height(x, y) + EYES + lift, -y)),
    true,
  );
let scene = stand.scene,
  sun: THREE.DirectionalLight,
  clock = 0,
  before = (_: { x: number; y: number; r: number }): void => {};
if (way === "game" && old3) {
  const heaven = sky(old3, scene),
    day = daylight(heaven, true);
  day.shift(1, 0);
  uni.uT.value = 100;
  sun = heaven.sun;
  await Promise.all([sprout(scene), fineTrees(scene)]);
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && !kept.has(o) && o.name !== "plant" && o.material.type !== "ShaderMaterial")
      o.visible = false;
    if (o instanceof THREE.BatchedMesh && !o.material.transparent) o.perObjectFrustumCulled = o.sortObjects = false;
  });
  const seen = sightOf();
  before = (cast) => {
    forest(camera, groves, cast);
    seen.step(stand.blocks.values(), camera, cast, 1);
  };
} else {
  const { month, hour } = world.get(),
    l = light(month, hour, 0),
    fit = dresser(way as Mode);
  sunWay.set(...l.way);
  scene = new THREE.Scene();
  sun = new THREE.DirectionalLight(new THREE.Color(...l.sun), l.power);
  sun.castShadow = true;
  Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.12, autoUpdate: false });
  Object.assign(sun.shadow.camera, { near: 1, far: 520 });
  scene.background = new THREE.Color(...l.haze);
  scene.fog = new THREE.Fog(new THREE.Color(...l.haze), 260, 1050);
  const fill = new THREE.HemisphereLight(new THREE.Color(...l.sky), new THREE.Color(...l.ground), l.fill),
    room = new THREE.Scene();
  room.background = new THREE.Color(...l.haze);
  scene.environment = old3
    ? new THREE.PMREMGenerator(old3).fromScene(room, 0, 0.1, 100).texture
    : new NodePMREM(new3!).fromScene(room, 0, 0.1, 100).texture;
  scene.environmentIntensity = l.mirror;
  renderer.toneMappingExposure = l.exposure;
  scene.add(
    sun,
    sun.target,
    fill,
    ...dressed(pieces, stand.blocks, fit),
    ...(await woods(stand.blocks.values(), way as Mode, fit)),
  );
}
const caster = old3 ?? ({ shadowMap: { needsUpdate: false } } as THREE.WebGLRenderer),
  shadows = shade(caster, sun);
const aim = (x: number, y: number, z: number) => {
  Object.assign(me, { x, y });
  uni.uMe.value.set(x, y, z);
  camera.position.set(x, z, -y);
};
const step = (): void => {
  camera.updateMatrixWorld();
  clock += TICK;
  const cast = shadows.step(clock, camera.position.y, "");
  if (new3 && caster.shadowMap.needsUpdate) {
    sun.shadow.needsUpdate = true;
    caster.shadowMap.needsUpdate = false;
  }
  before(cast);
};
const glide = (k: number): void => {
  const p = route.getPointAt((k % (FRAMES * 4)) / (FRAMES * 4));
  me.lift = Math.max(0, p.y - EYES - stand.height(p.x, -p.z));
  aim(p.x, -p.z, p.y);
  camera.lookAt(AIM);
  me.look = Math.atan2(-(AIM.z - p.z), AIM.x - p.x);
};
const place = (name: string): void => {
  const [x, y, lift, look, tilt] = PLACES[name],
    z = stand.height(x, y) + EYES + lift;
  Object.assign(me, { lift, look });
  aim(x, y, z);
  camera.lookAt(x + Math.cos(look), z + tilt, -y - Math.sin(look));
};
const draw = (): void => {
  renderer.render(scene as never, camera as never);
};
const pixel = new Uint8Array(4),
  done = async (): Promise<void> => {
    if (old3) {
      const gl = old3.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    } else await (new3!.backend as unknown as { device: GPUDevice }).device.queue.onSubmittedWorkDone();
  };
const frame = () => new Promise(requestAnimationFrame),
  middle = (list: number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1];
const triangles = (): number => {
  const { render } = renderer.info;
  return Math.round(render.triangles + (pipeline?.info.triangles ?? 0));
};

const taken = (): {
  taken: { meshes: number; instances: number; triangles: number };
  fell: Record<string, { meshes: number; triangles: number }>;
} | null => {
  if (!pipeline) return null;
  const got = { meshes: 0, instances: 0, triangles: 0 },
    fell: Record<string, { meshes: number; triangles: number }> = {},
    inner = pipeline as unknown as { pushRenderItem: (...a: unknown[]) => void; _shadowPass: boolean },
    was = inner.pushRenderItem;
  inner.pushRenderItem = (...a) => {
    const [list, o, g, m] = a as [
        { opaque: unknown[]; transparent: unknown[] },
        THREE.InstancedMesh,
        THREE.BufferGeometry,
        THREE.Material,
      ],
      had = list.opaque.length + list.transparent.length;
    was.apply(pipeline, a);
    if (inner._shadowPass) return;
    const many = o.isInstancedMesh ? o.count : 1,
      all = ((g.index?.count ?? g.getAttribute("position").count) / 3) * many;
    if (list.opaque.length + list.transparent.length === had) {
      got.meshes += 1;
      got.instances += many;
      got.triangles += all;
      return;
    }
    const why = `${o.name || o.type}: ${m.transparent ? "transparent" : m.side !== THREE.FrontSide ? "side" : g.getAttribute("normal") ? "other" : "no normal"}`;
    fell[why] ??= { meshes: 0, triangles: 0 };
    fell[why].meshes += 1;
    fell[why].triangles += all;
  };
  draw();
  delete (inner as Partial<typeof inner>).pushRenderItem;
  return { taken: got, fell };
};
const measure = async (n = FRAMES) => {
  const main: number[] = [],
    whole: number[] = [],
    tris: number[] = [],
    stamps: number[] = [],
    gl = old3?.getContext() as WebGL2RenderingContext | undefined,
    gpuTimer = new3 && ask.has("stamp") ? new GPUTimer(new3) : null,
    timer = ask.has("stamp") ? gl?.getExtension("EXT_disjoint_timer_query_webgl2") : null;
  for (let k = -WARM; k < n; k += 1) {
    if (k % 10 === 0) await frame();
    glide(((k + n) % n) * 4);
    const query = timer && gl ? gl.createQuery() : null,
      from = performance.now();
    if (query) gl!.beginQuery(timer!.TIME_ELAPSED_EXT, query);
    gpuTimer?.begin();
    step();
    draw();
    const spent = gpuTimer?.end();
    if (query) gl!.endQuery(timer!.TIME_ELAPSED_EXT);
    const handed = performance.now();
    await done();
    const end = performance.now();
    if (k < 0) continue;
    main.push(handed - from);
    whole.push(end - from);
    tris.push(triangles());
    if (query) {
      while (!gl!.getQueryParameter(query, gl!.QUERY_RESULT_AVAILABLE))
        await new Promise((go) => {
          setTimeout(go);
        });
      stamps.push(gl!.getQueryParameter(query, gl!.QUERY_RESULT) / 1e6);
      gl!.deleteQuery(query);
    }
    if (gpuTimer) stamps.push((await spent)?.delta ?? 0);
  }
  const r = (v: number) => +v.toFixed(2);
  return {
    way,
    whole: r(middle(whole)),
    worst: r(Math.max(...whole)),
    main: r(middle(main)),
    mainWorst: r(Math.max(...main)),
    gpu: stamps.length ? r(middle(stamps)) : null,
    triangles: middle(tris),
  };
};

stand.settle();
say("compiling");
glide(0);
step();
await renderer.compileAsync(scene as never, camera as never);
for (let k = 0; k < WARM; k += 1) {
  glide(k * 30);
  step();
  draw();
  await done();
  await frame();
}
const loaded = Math.round(performance.now()),
  sum = pieces.reduce(
    (all, p) => {
      all[p.key] = (all[p.key] ?? 0) + p.geometry.index!.count / 3;
      return all;
    },
    {} as Record<string, number>,
  );
let running = !ask.has("hold");
const bare = {
  way,
  loaded,
  errors,
  late: stand.late,
  models: stand.models,
  left,
  sum,
  trees: groves.reduce((all, g) => all + g.count, 0),
  meshes: scene.children.length,
  size: [renderer.domElement.width, renderer.domElement.height],
  sharp,
  info: () => ({
    memory: { ...renderer.info.memory },
    render: { ...renderer.info.render },
    pipeline: pipeline ? { ...pipeline.info } : null,
  }),
  measure,
  taken,
  show: async (name: string) => {
    place(name);
    for (let k = 0; k < WARM; k += 1) {
      step();
      draw();
      await done();
      await frame();
    }
  },
};
Object.assign(window, { bare });
const times: number[] = [];
let k = 0,
  last = performance.now(),
  told = 0;
const run = (now: number): void => {
  requestAnimationFrame(run);
  if (!running) return;
  glide(k);
  k += 1;
  step();
  draw();
  times.push(now - last);
  last = now;
  if (times.length > FRAMES) times.shift();
  if (now - told > 500 && times.length > 10) {
    told = now;
    say(
      `${way}  ${renderer.domElement.width} x ${renderer.domElement.height}\nmedian ${middle(times).toFixed(1)} ms\nworst  ${Math.max(...times).toFixed(1)} ms\n${(triangles() / 1e6).toFixed(2)} M triangles`,
    );
  }
};
if (ask.has("hold")) say(`${way} ready`);
requestAnimationFrame(run);
addEventListener("click", () => {
  running = !running;
});
