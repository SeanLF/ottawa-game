import { cn } from "cn";
import { type PointerEvent, useRef, useState, useSyncExternalStore } from "react";
import { input } from "../controls";
import { me } from "../core";
import { world } from "../world";
import { slotsOf, wheel } from "../wheel";
import { pictureOf } from "../wheel/pictures";
import { Sf } from "./glyphs";
import { Button } from "./ui/button";
import { useFrame, useView } from "./view";

const REACH = 52, EDGE = 1.35, HIGH = 1.2;
const taken = (e: PointerEvent<HTMLElement>) => { e.currentTarget.setPointerCapture(e.pointerId); };
/** The stick stands where his thumb comes down. Pushed over its edge he runs, or whatever he rides goes faster. */
const Stick = () => {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), from = useRef<[number, number] | null>(null);
  const show = (x: number, y: number, far: boolean) => { if (knob.current) knob.current.style.translate = `${x * REACH}px ${-y * REACH}px`; base.current?.toggleAttribute("data-far", far); };
  const moves = (e: PointerEvent) => {
    if (!from.current) return;
    const x = (e.clientX - from.current[0]) / REACH, y = (from.current[1] - e.clientY) / REACH, far = Math.hypot(x, y), k = 1 / Math.max(1, far);
    input.thumb([x * k, y * k], far > EDGE);
    show(x * k, y * k, far > EDGE);
  };
  const lets = () => { from.current = null; input.thumb([0, 0], false); show(0, 0, false); if (base.current) base.current.style.translate = ""; };
  return (
    <div className="absolute bottom-0 left-0 h-[58%] w-[36%] touch-none" onPointerDown={(e) => {
      const r = base.current?.getBoundingClientRect();
      if (from.current || !r || !base.current) return;
      taken(e);
      from.current = [e.clientX, e.clientY];
      base.current.style.translate = `${e.clientX - r.left - r.width / 2}px ${e.clientY - r.top - r.height / 2}px`;
      moves(e);
    }} onPointerMove={moves} onPointerUp={lets} onPointerCancel={lets}>
      <div ref={base} className="group absolute bottom-9 left-9 grid size-32 place-items-center rounded-full border-2 border-white/45 bg-black/22 data-far:border-white">
        <i ref={knob} className="size-14 rounded-full bg-white/90 shadow-lift" />
      </div>
    </div>
  );
};
const Push = ({ action, says, symbol, className }: { action: string; says: string; symbol: string; className: string }) => {
  const lets = () => { input.finger(action, false); };
  return <Button variant="pill" size="round" aria-label={says} className={cn("absolute touch-none opacity-90", className)} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { taken(e); input.finger(action, true); }} onPointerUp={lets} onPointerCancel={lets}><Sf name={symbol} className="size-6" /></Button>;
};
/** For a screen without keys: his left thumb walks, his right one has what the moment needs. */
export const Glass = () => {
  const device = useView("device"), keys = useView("keys"), hand = useView("hand"), ride = useSyncExternalStore(world.on, () => world.get().ride), [high, setHigh] = useState(me.lift > HIGH), rests = [useView("wheel") !== null, useView("finding"), useView("telling"), useView("sizing"), useView("map") === "large", useView("sheet") !== "none"].some(Boolean);
  useFrame(() => { if (me.lift > HIGH !== high) setHigh(!high); });
  if (device !== "touch" || rests) return null;
  const has = (action: string) => keys.some((c) => c.action === action), rides = ride !== "walk", armed = has("fire"), held = pictureOf(hand === "empty" ? slotsOf(0).find((s) => s.hand && s.hand !== "empty")?.id ?? "hands" : hand);
  return (
    <>
      <Stick />
      <div className="pointer-events-none! absolute right-6 bottom-6 size-52 *:pointer-events-auto touch-none">
        {armed ? <Push action="fire" says="Fire" symbol="scope" className="right-0 bottom-0 size-20!" /> : <Push action="rise" says="Up" symbol="arrow.up.to.line" className="right-0 bottom-0 size-20!" />}
        {rides ? <Push action="board" says="Get off" symbol="figure.walk" className="right-24 bottom-1 size-15!" /> : <Push action="arms" says="Take" symbol="hand.tap" className="right-24 bottom-1 size-15!" />}
        {high ? <Push action="sink" says="Down" symbol="arrow.down.to.line" className="right-19 bottom-19 size-15!" /> : has("signal") ? <Push action="signal" says="Horn" symbol="speaker.wave.2.fill" className="right-19 bottom-19 size-15!" /> : armed ? <Push action="rise" says="Up" symbol="arrow.up.to.line" className="right-19 bottom-19 size-15!" /> : null}
        <Button variant="pill" size="round" aria-label="Quick wheel" className="absolute right-1 bottom-24 size-15! opacity-90" onClick={wheel.open}><img src={held} alt="" draggable={false} className="size-11 object-contain" /></Button>
      </div>
    </>
  );
};
