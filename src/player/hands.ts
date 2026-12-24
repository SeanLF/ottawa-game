import { me } from "../core";
import { fingers } from "../fingers";

interface Ways { stride: (k: number) => void; tap: (x: number, y: number) => void }
export const hands = (canvas: HTMLElement, { stride, tap }: Ways) => {
  const hand = fingers();
  let pointer: [number, number] | null = null, press: { x: number; y: number; drag: boolean } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (hand.down(e) === 1) press = { x: e.clientX, y: e.clientY, drag: false }; else if (press) press.drag = true;
  });
  for (const end of ["pointerup", "pointercancel"] as const) canvas.addEventListener(end, (e) => hand.up(e));
  canvas.addEventListener("pointermove", (e) => {
    if (!e.buttons || !press) { pointer = e.pointerType === "mouse" ? [e.clientX, e.clientY] : null; return; }
    const { dx, dy, wider } = hand.move(e);
    press.drag ||= Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === "mouse" ? 7 : 12);
    if (!press.drag) return;
    me.look += dx * 0.003;
    me.tilt += dy * 0.003;
    pointer = null;
    if (wider) stride(wider * 0.05 * (1 + me.lift / 12));
  });
  canvas.addEventListener("click", (e) => { if (!press?.drag) tap(e.clientX, e.clientY); });
  canvas.addEventListener("pointerleave", () => { pointer = null; });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); stride(-Math.sign(e.deltaY) * Math.min(30, Math.abs(e.deltaY)) * 0.06 * (1 + me.lift / 12)); }, { passive: false });
  return () => pointer;
};
