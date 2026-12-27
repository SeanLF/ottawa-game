import type { WebGLRenderer } from "three";
import { extra, rateOf, turns } from "./beat.ts";

const EARLY = 2, SECOND = 1000, KEEP = 60;
type Surface = HTMLCanvasElement | OffscreenCanvas;
/** `most`: how many pictures a second may come now, when fewer than the screen shows. A phone at full load slows its chip down: 17 a second on Parliament Hill, and 53 after three seconds of rest. */
export const pace = (canvas: HTMLCanvasElement, hz: number, most: () => number | null = () => null) => {
  const twice = hz > 60 && "transferControlToOffscreen" in canvas, surface: Surface = twice ? Object.assign(canvas.transferControlToOffscreen(), { style: canvas.style, animate: canvas.animate.bind(canvas) }) : canvas;
  const gaps: number[] = [], fences: WebGLSync[] = [], done: number[] = [], channel = new MessageChannel();
  let gl: WebGL2RenderingContext | null = null, job: ((now: number) => void) | null = null, turn = 0, last = 0, cost = 6, due: number | null = null, drawn = -1;
  const settle = (): void => {
    if (!gl) return;
    const now = performance.now();
    while (fences.length && gl.getSyncParameter(fences[0], gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fences.shift() ?? null); done.push(now); }
    while (done.length && done[0] < now - SECOND) done.shift();
  };
  const run = (now: number): void => {
    if (!job || now <= drawn) return;
    drawn = now;
    const from = performance.now();
    job(now);
    cost += (performance.now() - from - cost) * 0.1;
    if (twice && gl && !gl.isContextLost()) { const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (fence) fences.push(fence); }
  };
  const between = (): void => {
    if (due === null || !job) return;
    if (performance.now() < due - 0.5) { channel.port2.postMessage(0); return; }
    const at = due;
    due = null;
    settle();
    if (fences.length < 2) run(at);
  };
  const frame = (now: number): void => {
    turn = requestAnimationFrame(frame);
    if (last) { gaps.push(now - last); if (gaps.length > KEEP) gaps.shift(); }
    last = now;
    due = null;
    const few = most();
    if (few !== null && !turns(now, drawn, few)) return;
    settle();
    run(now);
    if (!twice || document.hidden) return;
    due = extra(now, performance.now(), { period: 1000 / rateOf(gaps), cost }, fences.length);
    if (due !== null) setTimeout(() => channel.port2.postMessage(0), Math.max(0, due - performance.now() - EARLY));
  };
  channel.port1.onmessage = between;
  return {
    surface, twice,
    start: (renderer: WebGLRenderer, each: (now: number) => void): void => {
      const context = renderer.getContext();
      gl = context instanceof WebGL2RenderingContext ? context : null;
      job = each;
      surface.addEventListener("webglcontextrestored", () => { fences.length = 0; });
      turn = requestAnimationFrame(frame);
    },
    stop: (): void => { job = due = null; cancelAnimationFrame(turn); channel.port1.close(); },
    rate: (): number => most() ?? (twice ? 120 : rateOf(gaps)),
    held: (): boolean => most() !== null,
    finished: (): number | null => twice ? done.length : null,
  };
};
