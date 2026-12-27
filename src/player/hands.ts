import { input } from "../core/controls";
import { me } from "../core/core";
import { fingers } from "../traffic/fingers";

const EASE = 90;
/** Shares of the distance for each pixel. */
const SPREADS = 0.006,
  SCROLLS = 0.005,
  /** A browser sends a pinch as a scroll with much smaller steps. */ PINCHES = 4;
/** Radians for each pixel: a mouse button pulls the picture along, a finger turns his head its own way, as in games on phones. */
const PULLS = 0.003,
  TURNS = -0.003;
export interface Grab {
  press: (button: number) => void;
  release: (button: number) => void;
  calm: () => number;
}
interface Ways {
  glide: boolean /** Above zero is further away. */;
  zoom: (out: number) => void;
  tap: (x: number, y: number) => void;
}
export const hands = (canvas: HTMLElement, { glide, zoom, tap }: Ways) => {
  const hand = fingers();
  let pointer: [number, number] | null = null,
    press: { x: number; y: number; drag: boolean } | null = null,
    owedX = 0,
    owedY = 0,
    grab: Grab | null = null;
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener("mousedown", (e) => {
    if (!grab) return;
    if (!locked()) Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    grab.press(e.button);
  });
  addEventListener("mouseup", (e) => {
    grab?.release(e.button);
  });
  canvas.addEventListener("mousemove", (e) => {
    if (!grab || !(locked() || e.buttons)) return;
    const k = 0.0022 * grab.calm();
    owedX -= e.movementX * k;
    owedY -= e.movementY * k;
  });
  canvas.addEventListener("contextmenu", (e) => {
    if (grab) e.preventDefault();
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (grab && e.pointerType === "mouse") return;
    canvas.setPointerCapture(e.pointerId);
    if (hand.down(e) === 1) press = { x: e.clientX, y: e.clientY, drag: false };
    else if (press) press.drag = true;
  });
  for (const end of ["pointerup", "pointercancel"] as const) canvas.addEventListener(end, (e) => hand.up(e));
  canvas.addEventListener("pointermove", (e) => {
    if (grab && e.pointerType === "mouse") {
      pointer = null;
      return;
    }
    if (!e.buttons || !press) {
      pointer = e.pointerType === "mouse" ? [e.clientX, e.clientY] : null;
      return;
    }
    const { dx, dy, wider } = hand.move(e);
    press.drag ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === "mouse" ? 7 : 12);
    if (!press.drag) return;
    const by = e.pointerType === "mouse" ? PULLS : TURNS;
    if (glide) {
      owedX += dx * by;
      owedY += dy * by;
    } else {
      me.look += dx * by;
      me.tilt += dy * by;
    }
    pointer = null;
    if (wider) zoom(-wider * SPREADS);
  });
  canvas.addEventListener("click", (e) => {
    if (grab) {
      if (input.device() !== "mouse") {
        grab.press(0);
        grab.release(0);
      }
    } else if (!press?.drag) tap(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = null;
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(Math.sign(e.deltaY) * Math.min(30, Math.abs(e.deltaY) * (e.ctrlKey ? PINCHES : 1)) * SCROLLS);
    },
    { passive: false },
  );
  /** Safari on a computer tells of a pinch in its own way; on a touch screen the fingers above have told already. */
  let was = 1;
  if (!navigator.maxTouchPoints)
    for (const kind of ["gesturestart", "gesturechange"])
      canvas.addEventListener(
        kind,
        (e) => {
          e.preventDefault();
          const { scale } = e as Event & { scale: number };
          if (kind === "gesturechange") zoom(-Math.log(scale / was));
          was = scale;
        },
        { passive: false },
      );
  return {
    at: () => pointer,
    seize: (to: Grab | null): void => {
      grab = to;
      press = null;
      pointer = null;
      owedX = owedY = 0;
      if (!to && locked()) document.exitPointerLock();
    },
    glide: (dt: number): void => {
      if (!owedX && !owedY) return;
      const k = Math.abs(owedX) + Math.abs(owedY) < 1e-4 ? 1 : 1 - Math.exp(-EASE * dt);
      me.look += owedX * k;
      me.tilt += owedY * k;
      owedX -= owedX * k;
      owedY -= owedY * k;
    },
  };
};
