import plan from "./walked.json" with { type: "json" };
import { type Frame, owners, pace, type Seen } from "./walked-read.ts";

const { webkit } = await import("playwright");
interface Told {
  frames: Frame[];
  walked: number;
  draws: number;
  recorded: number;
  memory: Record<"total" | "texturesSize", number>;
  seen: Seen[];
}
const builds = process.argv.slice(2),
  { QUERY: query = plan.query, ONLY: only, OWNERS: asked } = process.env,
  mb = (bytes: number): number => Math.round(bytes / 2 ** 20);
if (!builds.length) throw new Error("say which builds: walked.ts http://127.0.0.1:8911/ http://127.0.0.1:8912/");

const EARLY = `navigator.getGamepads = () => [];
window.told = { frames: [], walked: 0, draws: 0, recorded: 0 };
window.__THREE_DEVTOOLS__ = new EventTarget();
window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
  if (detail.isWebGPURenderer || detail.isRenderer) window.watched ??= detail;
});
const ask = requestAnimationFrame.bind(window), inside = new WeakMap();
window.requestAnimationFrame = (work) => ask((at) => {
  const from = performance.now();
  work(at);
  told.frames.push([at, performance.now() - from]);
});
for (const Kind of [GPURenderPassEncoder, GPURenderBundleEncoder])
  for (const name of ["draw", "drawIndexed", "drawIndirect", "drawIndexedIndirect"]) {
    const was = Kind.prototype[name];
    Kind.prototype[name] = function (...all) {
      if (Kind === GPURenderPassEncoder) told.draws += 1;
      else inside.set(this, (inside.get(this) ?? 0) + 1);
      return was.apply(this, all);
    };
  }
const finish = GPURenderBundleEncoder.prototype.finish, run = GPURenderPassEncoder.prototype.executeBundles;
GPURenderBundleEncoder.prototype.finish = function (...all) {
  const made = finish.apply(this, all);
  inside.set(made, inside.get(this) ?? 0);
  told.recorded += 1;
  return made;
};
GPURenderPassEncoder.prototype.executeBundles = function (all) {
  const list = [...all];
  for (const one of list) told.draws += inside.get(one) ?? 0;
  return run.call(this, list);
};`;
const LOOK = `(async () => {
  const { scene, camera, THREE } = lab, turn = () => new Promise(requestAnimationFrame), many = ${plan.frames};
  await turn();
  Object.assign(told, { frames: [], draws: 0, recorded: 0 });
  for (let k = 0; k < many; k += 1) await turn();
  const calm = { frames: told.frames, draws: told.draws / many, recorded: told.recorded };
  const shared = THREE.StandardDrawingPipeline.prototype, was = shared.project;
  shared.project = function (o, ...all) {
    told.walked += 1;
    return was.call(this, o, ...all);
  };
  for (let k = 0; k < 20; k += 1) await turn();
  shared.project = was;
  const all = new Map(), frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const signed = ({ geometry: g, material: m, count, instanceMatrix }) => [g.id, g.index?.version, g.drawRange.count, count,
    instanceMatrix?.version, [m].flat()[0].id, ...Object.values(g.attributes).map((a) => (a.data ?? a).version)].join();
  const named = (o) => {
    const way = [], [m] = [o.material].flat();
    for (let p = o.parent; p && p !== scene; p = p.parent) way.unshift(p.name || p.type);
    return [...way.slice(0, 2), (m.name || m.customProgramCacheKey()).slice(0, 34)].join(" > ");
  };
  const look = () => scene.traverse((o) => {
    if (!o.isMesh) return;
    const now = signed(o), had = all.get(o);
    if (had) {
      had.moved ||= !had.at.equals(o.matrixWorld);
      had.changed ||= had.now !== now;
      return;
    }
    let drawn = o.layers.test(camera.layers) && (!o.frustumCulled || frustum.intersectsObject(o));
    for (let p = o; p; p = p.parent) drawn &&= p.visible;
    all.set(o, { owner: named(o), drawn, moved: false, changed: false, at: o.matrixWorld.clone(), now });
  });
  for (let k = 0; k < ${asked ? plan.looks : 0}; k += 1) {
    look();
    for (let j = 0; j < 4; j += 1) await turn();
  }
  return { ...calm, walked: told.walked / 20, memory: { ...watched.info.memory },
    seen: [...all.values()].map(({ owner, drawn, moved, changed }) => ({ owner, drawn, moved, changed })) };
})()`;
const visit = async (build: string, { name, ...at }: (typeof plan.places)[number]): Promise<void> => {
  const browser = await webkit.launch({ headless: true }),
    wrong: string[] = [];
  try {
    const [width, height] = plan.size,
      page = await browser.newPage({ viewport: { width, height } }),
      place = Object.entries(at).map(([key, value]) => `${key}=${value}`);
    page.on("pageerror", (error) => wrong.push(String(error)));
    page.on("console", (m) => m.type() === "error" && !m.text().includes("404") && wrong.push(m.text()));
    await page.addInitScript(EARLY);
    await page.goto(`${build}?${[query, ...place].join("&")}`, { waitUntil: "commit" });
    await page.waitForFunction("window.lab && document.documentElement.dataset.open !== undefined", undefined, {
      timeout: 45_000,
    });
    await page.waitForTimeout(plan.settle * 1000);
    const { frames, walked, draws, recorded, memory, seen } = await page.evaluate<Told>(LOOK);
    console.log(
      JSON.stringify({
        place: name,
        build,
        ...pace(frames),
        walked: Math.round(walked),
        draws: Math.round(draws),
        recorded,
        graphics: mb(memory.total),
        textures: mb(memory.texturesSize),
      }),
    );
    for (const o of owners(seen)) console.log(`  ${o.drawn} drawn, ${o.still} of ${o.all} still: ${o.owner}`);
    for (const line of new Set(wrong)) console.error(`  ${line.slice(0, 300)}`);
    if (wrong.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
};
for (const place of plan.places)
  if (!only || place.name.includes(only)) for (const build of builds) await visit(build, place);
