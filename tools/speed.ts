import { spawn } from "node:child_process";
import { globSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { at, extraIn, type Frame, type Profile } from "./speed-frames.ts";
import plan from "./speed.json" with { type: "json" };

interface Told {
  frames: Frame[];
  mark: number;
  gpu: Record<string, number>;
  draws: number;
  triangles: number;
}
type Send = <T>(method: string, params?: object) => Promise<T>;
const base = process.argv[2] ?? "http://127.0.0.1:8488/",
  { SHOTS, ONLY, NAMES = "8" } = process.env,
  chrome =
    process.env.CHROME ??
    globSync(
      join(homedir(), "Library/Caches/ms-playwright/chromium-*/*/*.app/Contents/MacOS/Google Chrome for Testing"),
    ).at(-1);
if (!chrome) throw new Error("no Chromium here: name its program in CHROME");

const EARLY = `navigator.getGamepads = () => [];
{
  const ask = window.requestAnimationFrame.bind(window), spent = window.speedSpent = new Map();
  window.requestAnimationFrame = (work) => ask((t) => {
    const from = performance.now();
    work(t);
    spent.set(t, (spent.get(t) ?? 0) + performance.now() - from);
  });
}`;
const watch = (seconds: number): string => `(async () => {
  const { renderer } = window.lab, { backend } = renderer, turn = () => new Promise(requestAnimationFrame),
    speedMark = () => { const t = performance.now(); while (performance.now() - t < 8); return t; };
  await turn();
  const mark = speedMark(), frames = [], gpu = {}, calls = [], faces = [];
  window.speedSpent.clear();
  backend.trackTimestamp = backend.hasFeature("timestamp-query");
  const { info } = renderer;
  let last = await turn();
  for (const end = last + ${seconds * 1000}; last < end;) {
    const now = await turn();
    frames.push({ at: last, ms: now - last, script: window.speedSpent.get(last) ?? 0 });
    calls.push(info.render.calls); faces.push(info.render.triangles);
    last = now;
  }
  const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0;
  const pool = backend.timestampQueryPool?.render;
  if (pool) {
    const { resultBuffer: buffer } = pool, open = buffer.getMappedRange, list = [];
    let marks = [];
    buffer.getMappedRange = function (...range) {
      const got = open.apply(this, range), times = new BigUint64Array(got),
        frame = marks.at(-1)?.[0].split(":f")[1],
        mine = marks.filter(([name]) => name.endsWith(":f" + frame)).map(([, k]) => [Number(times[k]), Number(times[k + 1])]);
      if (mine.length) list.push((Math.max(...mine.map(([, end]) => end)) - Math.min(...mine.map(([from]) => from))) / 1e6);
      return got;
    };
    for (let k = 0; k < 20; k++) { await turn(); marks = [...pool.queryOffsets]; await backend.resolveTimestampsAsync("render"); }
    delete buffer.getMappedRange;
    gpu.ms = mid(list);
  }
  backend.trackTimestamp = false;
  return { frames, mark, gpu, draws: mid(calls), triangles: mid(faces) };
})()`;

const open = async (home: string) => {
  const child = spawn(
    chrome,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${home}`,
      "--no-first-run",
      "--mute-audio",
      "--enable-unsafe-webgpu",
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--use-angle=metal",
      `--window-size=${plan.size.join()}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const port = await new Promise<string>((found, failed) => {
    child.once("exit", () => failed(new Error("Chromium stopped")));
    child.stderr.on("data", (text: Buffer) => {
      const got = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(String(text));
      if (got) found(got[1]);
    });
  });
  const pages = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as {
      type: string;
      webSocketDebuggerUrl: string;
    }[],
    page = pages.find((p) => p.type === "page");
  if (!page) throw new Error("Chromium has no page");
  return { child, socket: new WebSocket(page.webSocketDebuggerUrl) };
};
const talk = async (socket: WebSocket): Promise<Send> => {
  const waits = new Map<number, (answer: { result?: unknown; error?: { message: string } }) => void>();
  let count = 0;
  socket.addEventListener("message", ({ data }) => {
    const told = JSON.parse(String(data)) as { id?: number; result?: unknown; error?: { message: string } };
    if (told.id !== undefined) waits.get(told.id)?.(told);
  });
  await new Promise((opened) => socket.addEventListener("open", opened, { once: true }));
  return <T>(method: string, params: object = {}) =>
    new Promise<T>((done, failed) => {
      count += 1;
      waits.set(count, ({ result, error }) => {
        if (error) failed(new Error(`${method}: ${error.message}`));
        else done(result as T);
      });
      socket.send(JSON.stringify({ id: count, method, params }));
    });
};
const rest = (seconds: number): Promise<void> => new Promise((done) => setTimeout(done, seconds * 1000));
const run = async <T>(send: Send, expression: string): Promise<T> => {
  const { result, exceptionDetails: wrong } = await send<{
    result: { value: T };
    exceptionDetails?: { exception?: { description?: string } };
  }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (wrong) throw new Error(wrong.exception?.description ?? "the page failed");
  return result.value;
};
const measure = async (send: Send, { name, ...at_ }: (typeof plan.places)[number]) => {
  const query = Object.entries(at_).map(([key, value]) => `${key}=${value}`);
  await send("Page.navigate", { url: `${base}?${[plan.query, ...query].join("&")}` });
  while (!(await run<boolean>(send, "Boolean(window.lab && document.documentElement.dataset.open !== undefined)")))
    await rest(0.3);
  await rest(plan.settle);
  if (SHOTS) {
    const { data } = await send<{ data: string }>("Page.captureScreenshot");
    writeFileSync(join(SHOTS, `${name.replaceAll(" ", "-")}.png`), data, "base64");
  }
  const calm = await run<Told>(send, watch(plan.seconds));
  await send("Profiler.start");
  const { frames, mark } = await run<Told>(send, watch(plan.seconds)),
    { profile } = await send<{ profile: Profile }>("Profiler.stop"),
    ms = calm.frames.map((f) => f.ms),
    script = calm.frames.map((f) => f.script);
  console.log(
    `${name}: ${ms.filter((v) => v > 25).length} late frames of ${ms.length}; frame ${at(ms, 0.5).toFixed(1)}, 99% ${at(ms, 0.99).toFixed(1)}, worst ${at(ms, 1).toFixed(1)} ms; script ${at(script, 0.5).toFixed(1)}, 99% ${at(script, 0.99).toFixed(1)}, worst ${at(script, 1).toFixed(1)} ms; GPU ${(calm.gpu.ms ?? 0).toFixed(1)} ms; ${calm.draws} draws, ${(calm.triangles / 1e6).toFixed(2)} M triangles`,
  );
  const extra = extraIn(profile, frames, mark).slice(0, Number(NAMES));
  console.log(`  more in the 3 worst: ${extra.map(([what, more]) => `${what} ${more.toFixed(1)}`).join(", ")}`);
};

const home = mkdtempSync(join(tmpdir(), "speed-")),
  { child, socket } = await open(home);
try {
  const send = await talk(socket),
    refused = new Set<string>();
  socket.addEventListener("message", ({ data }) => {
    const said = /pipeline creation failed[^"]{0,300}/.exec(String(data))?.[0];
    if (said) refused.add(said.replaceAll("\\n", " "));
  });
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Profiler.enable");
  await send("Profiler.setSamplingInterval", { interval: 500 });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: EARLY });
  const [width, height] = plan.size;
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  for (const place of plan.places) if (!ONLY || place.name.includes(ONLY)) await measure(send, place);
  if (refused.size) {
    console.error(`WebGPU refused ${refused.size} looks, so those things are not drawn:\n${[...refused].join("\n")}`);
    process.exitCode = 1;
  }
} finally {
  socket.close();
  const ended = new Promise((done) => child.once("exit", done));
  child.kill();
  await ended;
  rmSync(home, { recursive: true, force: true, maxRetries: 5 });
}
