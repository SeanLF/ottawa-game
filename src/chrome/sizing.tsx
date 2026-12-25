import { useEffect, useRef, useSyncExternalStore } from "react";
import { input } from "../controls";
import { ease } from "./ease.ts";
import { Keys } from "./glyphs";
import { stepped } from "./steps.ts";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Slider } from "./ui/slider";
import { show, useFrame, useView } from "./view";

const LEAST = 0.9, MOST = 1.6, STEP = 0.1;
/** Before the first lesson: how large he wants the text. Its width does not follow the size, so the slider stays under his hand. */
const Question = () => {
  const size = useSyncExternalStore(ease.on, () => ease.get().size), box = useRef<HTMLDivElement>(null), held = useRef(0);
  const set = (to: number) => ease.set({ size: Math.round(Math.min(MOST, Math.max(LEAST, to)) * 10) / 10 }), on = () => { ease.set({}); show("sizing", false); };
  useEffect(() => {
    input.layer("sizing", true);
    input.on("onward", on);
    box.current?.querySelector("input")?.focus({ preventScroll: true });
    return () => input.layer("sizing", false);
  }, []);
  useFrame((dt) => { const [to, wait] = stepped(held.current, input.stick("sizes")[0], dt); held.current = wait; if (to) set(ease.get().size + to * STEP); });
  return (
      <Card ref={box} role="dialog" aria-label="Size of text and buttons" onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); on(); } }} className="pointer-events-auto w-[30vw] gap-0 rounded-2xl px-[1.6vw] max-sm:px-[5vw] pt-4 pb-3.5 shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet max-wide:w-[46vw] max-sm:w-[92vw] starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0">
        <h2 className="text-[1.0625rem] leading-6 font-semibold text-balance">Size of text and buttons</h2>
        <div className="mt-2 flex items-center gap-[0.9vw] max-sm:gap-[3vw]"><span aria-hidden className="text-[12px] font-semibold">A</span><Slider aria-label="Size of text and buttons" min={LEAST} max={MOST} step={STEP} value={[size]} onValueChange={(v) => set(Array.isArray(v) ? v[0] : v)} className="flex-1" /><span aria-hidden className="text-[22px] leading-none font-semibold">A</span></div>
        <p className="mt-2 text-sm text-pretty text-muted-foreground">Contrast and colours are in the menu.</p>
        <Button size="lg" onClick={on} className="mt-3 h-10 w-full gap-2 text-[0.9375rem]">Go on<Keys action="onward" /></Button>
      </Card>
  );
};
export const Sizing = () => (useView("sizing") ? <Question /> : null);
