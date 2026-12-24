import type { WebGLRenderer } from "three";
import { StatsProfiler } from "stats-gl";
import "./stats.css";

export interface Facts { blocks: number; growing: number; built: number; photos: number; fronts: number; x: number; y: number; height: number; speed: number; scale: number }
const SIZES = ["off", "small", "large"] as const, SPAN = 180, SLOW = 1000 / 30;
const whole = new Intl.NumberFormat("en"), short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const stats = (renderer: WebGLRenderer, facts: () => Facts) => {
  const box = document.createElement("section"), graph = document.createElement("canvas"), list = document.createElement("dl"), core = new StatsProfiler({ trackGPU: true, logsPerSecond: 4 }), frames = new Float32Array(SPAN);
  let size = Math.max(0, SIZES.indexOf((localStorage.getItem("stats") ?? "off") as "off")), head = 0, last = performance.now(), told = 0;
  box.id = "stats";
  box.setAttribute("aria-label", "Statistics");
  graph.width = SPAN * 2;
  graph.height = 72;
  box.append(graph, list);
  document.body.append(box);
  core.init(renderer.domElement);
  const show = () => { box.dataset.size = SIZES[size]; localStorage.setItem("stats", SIZES[size]); told = 0; };
  const cycle = () => { size = (size + 1) % SIZES.length; show(); };
  show();
  addEventListener("keydown", (e) => { if (e.code === "KeyN" && !e.repeat && !e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLInputElement)) cycle(); });
  const plot = () => {
    const pen = graph.getContext("2d");
    if (!pen) return;
    pen.clearRect(0, 0, graph.width, graph.height);
    for (let k = 0; k < SPAN; k += 1) {
      const ms = frames[(head + k) % SPAN], tall = Math.min(1, ms / 50) * graph.height;
      pen.fillStyle = ms > SLOW ? "#ff8a5c" : ms > 18 ? "#ffd479" : "#8fe3a8";
      pen.fillRect(k * 2, graph.height - tall, 2, tall);
    }
    pen.fillStyle = "#fff5";
    pen.fillRect(0, graph.height * (1 - 16.7 / 50), graph.width, 1);
  };
  const tell = () => {
    const { fps, cpu, gpu } = core.getData(), f = facts(), { render, memory } = renderer.info, sorted = Float32Array.from(frames).filter((v) => v > 0).sort(), worst = sorted[Math.floor(sorted.length * 0.99)] ?? 0;
    const rows: [string, string][] = [["FPS", String(Math.round(fps))]];
    if (size === 2) rows.push(["1% low", worst ? String(Math.round(1000 / worst)) : "0"], ["Script", `${cpu.toFixed(1)} ms`], ...(gpu > 0 ? [["Graphics", `${gpu.toFixed(1)} ms`] as [string, string]] : []), ["Picture", `${renderer.domElement.width} × ${renderer.domElement.height} (${f.scale}×)`], ["Triangles", short.format(render.triangles)], ["Draw calls", whole.format(render.calls)], ["Shapes, textures", `${whole.format(memory.geometries)}, ${whole.format(memory.textures)}`], ["Blocks", `${f.blocks}${f.growing ? ` (+${f.growing} growing)` : ""}`], ["Last block took", `${Math.round(f.built)} ms`], ["Detailed blocks", String(f.fronts)], ["Photo streets", String(f.photos)], ["Place", `${Math.round(f.x)}, ${Math.round(f.y)} at ${Math.round(f.height)} m`], ["Speed", `${Math.round(f.speed * 3.6)} km/h`]);
    else rows.push(["Frame", `${(1000 / Math.max(1, fps)).toFixed(1)} ms`], ["Blocks", String(f.blocks)]);
    list.replaceChildren(...rows.map(([name, value]) => { const row = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = name; b.textContent = value; row.append(a, b); return row; }));
  };
  return {
    cycle,
    begin: () => core.begin(),
    end: () => {
      core.end();
      core.update();
      const now = performance.now();
      frames[head] = now - last;
      head = (head + 1) % SPAN;
      last = now;
      if (!size) return;
      if (size === 2) plot();
      if (now - told > 250) { told = now; tell(); }
    },
  };
};
