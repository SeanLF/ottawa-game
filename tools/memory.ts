import type { Page } from "playwright";
import plan from "./memory.json" with { type: "json" };
import { keptIn, type Reading, shapesOf, wrongIn } from "./memory-read.ts";
import { TRIANGLES } from "./triangles.ts";

process.env.DEBUG = "pw:browser";
const { devices, webkit } = await import("playwright");
type Memory = Record<"attributesSize" | "indexAttributesSize" | "texturesSize" | "total" | "programs", number>;
const base = process.argv[2] ?? "http://127.0.0.1:8489/",
  { defaultBrowserType: _, ...device } = devices[plan.device],
  only = process.env.ONLY ?? "walk,steps",
  does = (part: string): boolean => only.split(",").includes(part),
  kept = new Map<string, number>(),
  mb = (bytes: number): number => Math.round(bytes / 2 ** 20);

const tell = process.stderr.write.bind(process.stderr);
process.stderr.write = ((text: string, ...rest: []) => {
  if (!text.includes("pw:browser")) return tell(text, ...rest);
  for (const line of text.split("\n")) keptIn(kept, line);
  return true;
}) as typeof process.stderr.write;

const EARLY = `navigator.getGamepads = () => [];
localStorage.setItem("welcomed", "1");
Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });
window.__THREE_DEVTOOLS__ = new EventTarget();
window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail }) => {
  if (detail.isWebGPURenderer || detail.isRenderer) window.watched = detail;
});`;
const SHADERS = `(() => {
const shapesOf = ${shapesOf}, own = new Set(), bare = new Set(), make = GPUDevice.prototype.createShaderModule;
const sum = (text) => { let a = 0x811c9dc5, b = 0x1000193; for (let i = 0; i < text.length; i += 1) { a = Math.imul(a ^ text.charCodeAt(i), 16777619); b = Math.imul(b ^ text.charCodeAt(i), 2246822519); } return a + " " + b; };
window.__alike = 0;
GPUDevice.prototype.createShaderModule = function (how) {
  const [one, shape] = shapesOf(how.code);
  own.add(sum(one));
  bare.add(sum(shape));
  window.__alike = own.size - bare.size;
  return make.call(this, how);
};
})();`;
const read = async (page: Page, step: string): Promise<Reading> => {
  kept.clear();
  for (let k = 0; k < 2; k += 1) {
    await page.requestGC();
    await page.waitForTimeout(700);
  }
  if (!kept.size) throw new Error(`${step}: Safari told nothing about its clean-up, so the page was not measured`);
  const memory = await page.evaluate(() => {
      const page = window as unknown as { watched: { info: { memory: Memory } }; __alike?: number };
      return { ...page.watched.info.memory, alike: page.__alike };
    }),
    triangles = await page.evaluate(() => {
      const counted = (window as unknown as { __triangles?: { drawn: number; shaded: number } }).__triangles;
      return counted ? { ...counted } : null;
    });
  const { alike } = memory;
  if (alike === undefined) throw new Error(`${step}: the shader hook did not run, so the page was not measured`);
  if (!triangles?.drawn) throw new Error(`${step}: the triangle hook counted nothing, so the page was not measured`);
  const reading = {
    step,
    page: Math.round(Math.max(0, ...kept.values())),
    textures: mb(memory.texturesSize),
    shapes: mb(memory.attributesSize + memory.indexAttributesSize),
    graphics: mb(memory.total),
    drawn: Math.round(triangles.drawn / 1000),
    shaded: Math.round(triangles.shaded / 1000),
    programs: memory.programs,
    alike,
  };
  console.log(JSON.stringify(reading));
  return reading;
};
const steps: Record<string, (page: Page) => Promise<void>> = {
  menu: async (page) => {
    const menu = page.getByRole("dialog").first();
    await page.getByRole("button", { name: "Menu", exact: true }).tap();
    for (const name of plan.tabs) {
      const tab = menu.getByRole("tab", { name, exact: true });
      await tab.tap();
      await menu.getByRole("tab", { name, exact: true, selected: true }).waitFor({ timeout: 5000 });
      await page.waitForTimeout(500);
    }
    await menu.getByRole("button", { name: "Close", exact: true }).tap();
    await menu.waitFor({ state: "hidden", timeout: 5000 });
  },
  turn: async (page) => {
    for (const [width, height] of [
      [393, 660],
      [734, 343],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(900);
      const wide = await page.evaluate(() => {
        const { width: w, height: h } = document.querySelector("canvas")!.getBoundingClientRect();
        return [Math.round(w), Math.round(h)];
      });
      if (wide.join() !== [width, height].join())
        throw new Error(`turned to ${width}x${height}, the picture is ${wide}`);
    }
  },
};

const ram = String(plan.ram * 2 ** 30),
  env = {
    ...(process.env as Record<string, string>),
    JSC_logGC: "1",
    __XPC_JSC_logGC: "1",
    JSC_forceRAMSize: ram,
    __XPC_JSC_forceRAMSize: ram,
  },
  browser = await webkit.launch({ env });
try {
  const page = await (await browser.newContext(device)).newPage();
  await page.addInitScript(EARLY);
  await page.addInitScript(TRIANGLES);
  await page.addInitScript(SHADERS);
  await page.goto(`${base}?${plan.query}`, { waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, { timeout: 30_000 });
  await page.waitForTimeout(plan.settle * 1000);
  const readings = [await read(page, "open")];
  await page.getByRole("button", { name: "Skip" }).tap();
  await page.setViewportSize({ width: 393, height: 660 });
  await page.waitForTimeout(900);
  if (does("walk")) {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForTimeout(plan.walk.turnAt * 1000);
    await page.keyboard.down("ArrowLeft");
    await page.waitForTimeout(plan.walk.turnFor * 1000);
    await page.keyboard.up("ArrowLeft");
    await page.waitForTimeout((plan.walk.forward - plan.walk.turnAt - plan.walk.turnFor) * 1000);
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await page.waitForTimeout(plan.walk.rest * 1000);
    readings.push(await read(page, "walk"));
  }
  await page.setViewportSize({ width: 734, height: 343 });
  await page.waitForTimeout(900);
  if (does("walk")) {
    await page.waitForTimeout(plan.sound * 1000);
    readings.push(await read(page, "sound"));
  }
  for (const [name, act] of does("steps") ? Object.entries(steps) : [])
    for (let round = 1; round <= plan.rounds; round += 1) {
      await act(page);
      if (round === 1 || round === plan.rounds) readings.push(await read(page, `${name} ${round}`));
    }
  const wrong = wrongIn(readings, plan);
  for (const line of wrong) console.error(line);
  if (wrong.length) process.exitCode = 1;
} finally {
  await browser.close();
}
