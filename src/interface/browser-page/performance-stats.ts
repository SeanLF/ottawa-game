import { StatsProfiler } from "stats-gl";
import type { WebGLRenderer } from "three";
import type { WebGPURenderer } from "three/webgpu";
import type { StatsSize } from "../../base/contracts/view.ts";
import { ease } from "../../base/core/accessibility-settings.ts";
import { toLngLat, toLocal } from "../../base/core/map-frame.ts";
import { say, see, show } from "../../base/core/ui-store.ts";
import { state } from "../../base/sound/audio-context.ts";
import { felt } from "../../play/player/haptics.ts";
import { codeOf, degreesOf } from "../hud/coordinates.ts";
import { live } from "../hud/view.ts";
import { gauge, share } from "./gpu-load.ts";
import { running } from "./new-build-check.ts";

export interface Facts {
  blocks: number;
  growing: number;
  built: number;
  fronts: number;
  x: number;
  y: number;
  height: number;
  speed: number;
  scale: number;
}
interface Now extends Facts {
  fps: number;
  cpu: number;
  gpu: number | null;
  memory: number;
  textureMemory: number;
  worst: number;
  wide: number;
  high: number;
  triangles: number;
  calls: number;
  shapes: number;
  textures: number;
}
const SIZES: StatsSize[] = ["off", "small", "large"],
  SPAN = 120,
  LATE = 25,
  SLOW = 1000 / 28;
const frameTime = (fps: number): number => 1000 / Math.max(1, fps);
const load = (ms: number | null, fps: number): string => {
  if (ms === null) return "not told";
  const part = share(ms, frameTime(fps));
  return part === null ? `${ms.toFixed(1)} ms` : `${ms.toFixed(1)} ms, ${Math.round(part)}%`;
};
const whole = new Intl.NumberFormat("en"),
  short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const version = running();
const grid = { toLngLat, toLocal };
export const readings: {
  name: string;
  says: string;
  head?: true;
  starts?: true;
  copies?: true;
  of: (n: Now) => string;
}[] = [
  { name: "fps", says: "fps", head: true, of: (n) => String(Math.round(n.fps)) },
  { name: "low", says: "1% low", head: true, of: (n) => (n.worst ? String(Math.round(1000 / n.worst)) : "0") },
  { name: "frame", says: "Frame", of: (n) => `${frameTime(n.fps).toFixed(1)} ms` },
  { name: "script", says: "Script", of: (n) => load(n.cpu, n.fps) },
  { name: "graphics", says: "Graphics", of: (n) => load(n.gpu, n.fps) },
  {
    name: "video memory",
    says: "Graphics memory",
    of: (n) => `${Math.round(n.memory / 1e6)}, ${Math.round(n.textureMemory / 1e6)} MB`,
  },
  { name: "picture", says: "Resolution", starts: true, of: (n) => `${n.wide} × ${n.high}` },
  { name: "triangles", says: "Triangles", of: (n) => short.format(n.triangles) },
  { name: "calls", says: "Draw calls", of: (n) => whole.format(n.calls) },
  { name: "shapes", says: "Shapes, textures", of: (n) => `${whole.format(n.shapes)}, ${whole.format(n.textures)}` },
  {
    name: "blocks",
    says: "Blocks, detailed",
    starts: true,
    of: (n) => `${n.blocks}${n.growing ? ` + ${n.growing}` : ""}, ${n.fronts}`,
  },
  { name: "built", says: "Last block took", of: (n) => `${Math.round(n.built)} ms` },
  {
    name: "speed",
    says: "Speed, height",
    starts: true,
    of: (n) => `${Math.round(n.speed * 3.6)} km/h, ${Math.round(n.height)} m`,
  },
  { name: "at", says: "Place", of: (n) => `${Math.round(n.x)}, ${Math.round(n.y)}` },
  { name: "degrees", says: "Copy latitude and longitude", copies: true, of: (n) => degreesOf(n.x, n.y, grid) },
  { name: "code", says: "Copy the Plus Code", copies: true, of: (n) => codeOf(n.x, n.y, grid) },
  { name: "version", says: "Version", starts: true, of: () => version },
  { name: "sound", says: "Sound", of: state },
  {
    name: "felt",
    says: "Vibration",
    of: () =>
      felt
        .slice(0, 1)
        .map((f) => `${f.cause} ${Math.round((performance.now() - f.at) / 1000)} s ago`)
        .join(""),
  },
];
export const brief: { name: string; says: string; of: (n: Now) => string }[] = [
  { name: "brief script", says: "ms script", of: (n) => String(Math.round(n.cpu)) },
  {
    name: "brief gpu",
    says: "ms gpu",
    of: (n) => (n.gpu === null ? "not told" : String(Math.round(n.gpu))),
  },
  { name: "brief triangles", says: "tris", of: (n) => short.format(n.triangles) },
  { name: "brief blocks", says: "blocks", of: (n) => `${n.blocks}${n.growing ? ` + ${n.growing}` : ""}` },
  { name: "brief calls", says: "draws", of: (n) => whole.format(n.calls) },
  { name: "brief built", says: "s a block", of: (n) => (n.built / 1000).toFixed(1) },
  { name: "brief version", says: "", of: () => version },
];
export const stats = (renderer: WebGLRenderer, real: WebGPURenderer, facts: () => Facts) => {
  const core = new StatsProfiler({ logsPerSecond: 4 }),
    frames = new Float32Array(SPAN),
    meter = gauge(real, () => see("stats") !== "off");
  let head = 0,
    last = performance.now(),
    told = 0;
  void core.init(real);
  const wears = (): void => {
    if (see("stats") === ease.get().stats) return;
    show("stats", ease.get().stats);
    told = 0;
    if (see("stats") === "off") meter.clear();
  };
  wears();
  ease.on(wears);
  const cycle = () => {
    ease.set({ stats: SIZES[(SIZES.indexOf(see("stats")) + 1) % SIZES.length] });
  };
  const plot = () => {
    const graph = live.get("frames"),
      pen = graph instanceof HTMLCanvasElement ? graph.getContext("2d") : null;
    if (!pen) return;
    const { width, height } = pen.canvas,
      ink = getComputedStyle(pen.canvas).color;
    pen.clearRect(0, 0, width, height);
    for (let k = 0; k < SPAN; k += 1) {
      const ms = frames[(head + k) % SPAN],
        tall = Math.min(1, ms / 50) * height;
      pen.globalAlpha = ms > LATE ? 1 : 0.28;
      pen.fillStyle = ms > SLOW ? "#ff453a" : ms > LATE ? "#ff9f0a" : ink;
      pen.fillRect((k * width) / SPAN, height - tall, width / SPAN - 0.5, tall);
    }
    pen.globalAlpha = 1;
  };
  const tell = () => {
    const { fps, cpu } = core.getData(),
      { render, memory } = renderer.info,
      vram = real.info.memory,
      sorted = Float32Array.from(frames)
        .filter((v) => v > 0)
        .sort();
    const own = facts(),
      now: Now = {
        ...own,
        fps,
        cpu,
        gpu: meter.read(),
        memory: vram.total,
        textureMemory: vram.texturesSize,
        worst: sorted[Math.floor(sorted.length * 0.99)] ?? 0,
        wide: renderer.domElement.width,
        high: renderer.domElement.height,
        triangles: render.triangles,
        calls: render.calls,
        shapes: memory.geometries,
        textures: memory.textures,
      };
    for (const r of [...readings, ...brief]) if (live.has(r.name)) say(r.name, r.of(now));
  };
  return {
    cycle,
    begin: () => {
      renderer.info.autoReset = false;
      renderer.info.reset();
      core.begin();
      meter.begin();
    },
    end: () => {
      meter.end();
      core.end();
      core.update();
      const now = performance.now(),
        size = see("stats");
      frames[head] = now - last;
      head = (head + 1) % SPAN;
      last = now;
      if (size === "off") return;
      plot();
      if (now - told > 250) {
        told = now;
        tell();
      }
    },
  };
};
