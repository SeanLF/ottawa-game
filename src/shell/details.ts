import { running } from "../page/news.ts";
import { PUBLIC } from "../core/ways.ts";
import { faultOf } from "./faults.ts";

const KEEPS = 6,
  FRAMES = 240,
  STALLS = 1000;
const faults: string[] = [],
  frames: number[] = [];
let last = 0;
const add = (thrown: unknown, place = ""): void => {
  const { says, at } = faultOf(thrown, place).value as { says: string; at: string },
    row = `${says} (${at})`;
  if (!faults.includes(row)) faults.push(row);
  if (faults.length > KEEPS) faults.shift();
};
if (PUBLIC && typeof addEventListener === "function") {
  addEventListener("error", ({ error, message, filename, lineno, colno }) =>
    add(error ?? message, `${filename.split("/").pop()}:${lineno}:${colno}`),
  );
  addEventListener("unhandledrejection", ({ reason }) => add(reason));
}
/** Every drawn frame, so that a note about a slow place can say how slow it was. */
export const frame = (now = performance.now()): void => {
  const ms = now - last;
  last = now;
  if (ms > STALLS) return;
  frames.push(ms);
  if (frames.length > FRAMES) frames.shift();
};
export interface Machine {
  build: string;
  browser: string;
  chip: string;
  screen: string;
  pad: string;
}
const paces = (ms: readonly number[]): string => {
  if (!ms.length) return "unknown";
  const s = [...ms].sort((a, b) => a - b),
    per = (v: number): number => Math.round(1000 / Math.max(1, v));
  return `${per(s[Math.floor(s.length / 2)])} per second, slowest ${per(s[Math.floor(s.length * 0.99)])}`;
};
/** What the box in the form adds, word for word as he reads it there. */
export const written = (
  { build, browser, chip, screen, pad }: Machine,
  ms: readonly number[] = frames,
  wrong: readonly string[] = faults,
): string =>
  [
    ["Version", build],
    ["Browser", browser],
    ["Graphics", chip],
    ["Picture", screen],
    ["Frames", paces(ms)],
    ["Controller", pad],
    ...wrong.map((w) => ["Error", w]),
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n")
    .slice(0, 3000);
export const machine = (canvas: HTMLCanvasElement | OffscreenCanvas): Machine => {
  const gl = canvas.getContext("webgl2"),
    named = gl?.getExtension("WEBGL_debug_renderer_info");
  return {
    build: running(),
    browser: navigator.userAgent,
    chip: String(gl?.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""),
    screen: `${canvas.width} × ${canvas.height}`,
    pad: navigator.getGamepads().find((p) => p)?.id ?? "",
  };
};
