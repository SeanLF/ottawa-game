import type { WebGLRenderer } from "three";
import { extra, rateOf, turns } from "./beat.ts";

const EARLY = 2,
  SECOND = 1000,
  KEEP = 60,
  /** Milliseconds after which a picture counts as done, whatever the chip says. */ LOST = 400;
type Surface = HTMLCanvasElement | OffscreenCanvas;
/** `most`: how many pictures a second may come now, when fewer than the screen shows. `direct`: each picture goes to the screen by itself, past the drawing of the page. When the page carries them, an iPhone runs its chip at a third of its speed after 18 seconds, however little there is to draw: 30 pictures a second and then 19. Handed over directly it held 41 to 58 for minutes. */
export const pace = (
  canvas: HTMLCanvasElement,
  hz: number,
  most: () => number | null = () => null,
  direct = hz > 60,
  {
    deep = 3,
    kick = 0,
  }: {
    /** Pictures that may wait for the chip at once. */ deep?: number /** Milliseconds without a picture once the chip has fallen to its low speed: that wakes it. */;
    kick?: number;
  } = {},
) => {
  const own = direct && "transferControlToOffscreen" in canvas,
    twice = own && hz > 60,
    surface: Surface = own
      ? Object.assign(canvas.transferControlToOffscreen(), {
          style: canvas.style,
          animate: canvas.animate.bind(canvas),
        })
      : canvas;
  const gaps: number[] = [],
    fences: { sync: WebGLSync; at: number }[] = [],
    done: number[] = [],
    channel = new MessageChannel();
  let gl: WebGL2RenderingContext | null = null,
    job: ((now: number) => void) | null = null,
    turn = 0,
    last = 0,
    cost = 6,
    due: number | null = null,
    drawn = -1,
    rest = 0,
    slow = 0,
    quick = 0;
  const settle = (): void => {
    if (!gl) return;
    const now = performance.now();
    while (
      fences.length &&
      (now - fences[0].at > LOST || gl.getSyncParameter(fences[0].sync, gl.SYNC_STATUS) === gl.SIGNALED)
    ) {
      gl.deleteSync(fences.shift()?.sync ?? null);
      done.push(now);
    }
    while (done.length && done[0] < now - SECOND) done.shift();
  };
  const run = (now: number): void => {
    if (!job || now <= drawn || now < rest) return;
    /** Slow for half a second after it was quick: the chip has gone down, not the city up. */
    if (kick && drawn > 0) {
      const gap = now - drawn;
      if (gap < 25) {
        quick += 1;
        slow = 0;
      } else if (gap < 200) slow += gap;
      if (quick > 30 && slow > 500) {
        rest = now + kick;
        quick = slow = 0;
      }
    }
    drawn = now;
    const from = performance.now();
    job(now);
    cost += (performance.now() - from - cost) * 0.1;
    if (own && gl && !gl.isContextLost()) {
      const sync = gl.fenceSync(
        gl.SYNC_GPU_COMMANDS_COMPLETE,
        0,
      ); /** While the city loads nothing is drawn, and unsent marks never come back: loads stood still at 74 %. */
      gl.flush();
      if (sync) fences.push({ sync, at: performance.now() });
    }
  };
  const between = (): void => {
    if (due === null || !job) return;
    if (performance.now() < due - 0.5) {
      channel.port2.postMessage(0);
      return;
    }
    const at = due;
    due = null;
    settle();
    if (fences.length < 2) run(at);
  };
  const frame = (now: number): void => {
    turn = requestAnimationFrame(frame);
    if (last) {
      gaps.push(now - last);
      if (gaps.length > KEEP) gaps.shift();
    }
    last = now;
    due = null;
    const few = most();
    if (few !== null && !turns(now, drawn, few)) return;
    settle();
    if (fences.length < (own ? deep : Infinity)) run(now);
    if (!twice || document.hidden) return;
    due = extra(now, performance.now(), { period: 1000 / rateOf(gaps), cost }, fences.length);
    if (due !== null) setTimeout(() => channel.port2.postMessage(0), Math.max(0, due - performance.now() - EARLY));
  };
  channel.port1.onmessage = between;
  return {
    surface,
    twice,
    start: (renderer: WebGLRenderer, each: (now: number) => void): void => {
      const context = renderer.getContext();
      gl = context instanceof WebGL2RenderingContext ? context : null;
      job = each;
      surface.addEventListener("webglcontextrestored", () => {
        fences.length = 0;
      });
      turn = requestAnimationFrame(frame);
    },
    stop: (): void => {
      job = due = null;
      cancelAnimationFrame(turn);
      channel.port1.close();
    },
    rate: (): number => most() ?? (twice ? 120 : rateOf(gaps)),
    held: (): boolean => most() !== null,
    finished: (): number | null => (twice ? done.length : null),
  };
};
