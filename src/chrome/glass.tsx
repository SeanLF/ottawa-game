import { cn } from "cn";
import { type PointerEvent, useRef, useState, useSyncExternalStore } from "react";
import { input } from "../controls";
import { me } from "../core";
import { sky } from "../fly/sky.ts";
import { jet } from "../planes/jet.ts";
import { crouched } from "../player/crouch.ts";
import { type Ride, rows } from "../player/move.ts";
import { world } from "../world";
import { slotsOf, wheel } from "../wheel";
import { pictureOf } from "../wheel/pictures";
import { Sf } from "./glyphs";
import { Button } from "./ui/button";
import { useFrame, useView } from "./view";

const REACH = 46, EDGE = 1.35;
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
  const lets = () => { from.current = null; base.current?.removeAttribute("data-on"); input.thumb([0, 0], false); show(0, 0, false); if (base.current) base.current.style.translate = ""; };
  return (
    <div className="absolute bottom-0 left-0 h-[58%] w-[36%] touch-none" onPointerDown={(e) => {
      const r = base.current?.getBoundingClientRect();
      if (from.current || !r || !base.current) return;
      taken(e);
      from.current = [e.clientX, e.clientY];
      base.current.toggleAttribute("data-on", true);
      base.current.style.translate = `${e.clientX - r.left - r.width / 2}px ${e.clientY - r.top - r.height / 2}px`;
      moves(e);
    }} onPointerMove={moves} onPointerUp={lets} onPointerCancel={lets}>
      <div ref={base} className="group absolute bottom-6 left-6 grid size-28 place-items-center rounded-full border-2 border-white/45 bg-black/22 transition-colors duration-100 data-far:border-white data-on:border-white/80 data-on:bg-black/40">
        <i ref={knob} className="size-12 rounded-full bg-white/90 shadow-lift" />
      </div>
    </div>
  );
};
/** From the thumb outward: what he needs most lies under it, the rest in a ring around it. */
const PLACES = ["right-0 bottom-0 size-18!", "right-20.5 bottom-0 size-14!", "right-16.5 bottom-16.5 size-14!", "right-1 bottom-22 size-14!", "right-37 bottom-0 size-14!"] as const;
interface Key { action: string; says: string; symbol: string; /** One press, however long the finger stays: what holding the key would open has its own button here. */ once?: boolean; /** There is something for it right now. */ calls?: boolean }
const Push = ({ action, says, symbol, once = false, calls = false, place }: Key & { place: string }) => {
  const lets = () => { input.finger(action, false); };
  return (
    <Button variant="pill" size="round" aria-label={says} className={cn("absolute touch-none flex-col gap-0.5 opacity-90 transition-[scale,background-color,color,box-shadow] [--down:#0000] data-down:bg-tint! data-down:text-white! data-down:opacity-100 data-down:ring-10 data-down:ring-white/45", calls && "bg-tint! text-white! opacity-100", place)} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { taken(e); input.finger(action, true); if (once) lets(); }} onPointerUp={lets} onPointerCancel={lets}>
      <Sf name={symbol} className="size-5.5" /><span className="text-[0.6875rem] leading-none font-semibold">{says}</span>
    </Button>
  );
};
const UP: Key = { action: "rise", says: "Up", symbol: "arrowshape.up.fill" }, DOWN: Key = { action: "sink", says: "Down", symbol: "arrowshape.down.fill" }, FLY: Key = { action: "rise", says: "Fly", symbol: "bird.fill" }, FIRE: Key = { action: "fire", says: "Fire", symbol: "scope" }, HORN: Key = { action: "signal", says: "Horn", symbol: "speaker.wave.2.fill" }, OFF: Key = { action: "board", says: "Get off", symbol: "figure.walk", once: true }, BRAKE: Key = { action: "jump", says: "Brake", symbol: "hand.raised.fill" };
const CROUCH: Key = { action: "crouch", says: "Crouch", symbol: "arrow.down.to.line" };
const HOP: Key = { action: "jump", says: "Jump", symbol: "arrowshape.up.fill", once: true };
/** The buttons of the moment, the most needed first, and no more than that. On foot a tap of "Fly" hops, as the space bar does, so a jump needs no button of its own. */
const keysOf = (now: { ride: Ride; high: boolean; inside: boolean; armed: boolean; horn: boolean; calls: boolean; low: boolean }): Key[] => {
  const use: Key = { action: "arms", says: "Use", symbol: "hand.tap", once: true, calls: now.calls }, fire = now.armed ? [FIRE] : [];
  if (now.ride !== "walk") { const own = rows[now.ride]; const horn = now.horn ? [HORN] : []; return own.engine || own.motor ? [...fire, BRAKE, OFF, ...horn] : [...fire, ...horn, OFF, HOP]; }
  if (now.high) return [...fire, UP, DOWN, ...(now.calls ? [use] : [])];
  return [...fire, use, ...(now.inside ? [] : [FLY]), ...(now.armed ? [{ ...CROUCH, calls: now.low }] : [])];
};
/** For a screen without keys: his left thumb walks, his right one has what the moment needs. */
export const Glass = () => {
  const device = useView("device"), keys = useView("keys"), hand = useView("hand"), notice = useView("notice"), told = useView("told"), ride = useSyncExternalStore(world.on, () => world.get().ride), [air, setAir] = useState({ high: false, inside: false, low: false }), rests = [useView("wheel") !== null, useView("finding"), useView("telling"), useView("sizing"), useView("map") === "large", useView("sheet") !== "none"].some(Boolean);
  useFrame(() => { const high = sky.up || jet.now !== null, inside = me.indoors !== null, low = crouched().down; if (high !== air.high || inside !== air.inside || low !== air.low) setAir({ high, inside, low }); });
  if (device !== "touch" || rests) return null;
  const has = (action: string) => keys.some((c) => c.action === action), held = pictureOf(hand === "empty" ? slotsOf(0).find((s) => s.hand && s.hand !== "empty")?.id ?? "hands" : hand);
  const [first, second, ...others] = keysOf({ ride, ...air, armed: has("fire"), horn: has("signal"), calls: told && notice.action === "arms" }), all = [first, second, others[0], undefined, others[1]];
  return (
    <>
      <Stick />
      <div className="pointer-events-none! absolute right-5 bottom-5 size-52 *:pointer-events-auto touch-none">
        {all.map((key, n) => key && <Push key={key.says} {...key} place={PLACES[n]} />)}
        <Button variant="pill" size="round" aria-label="Quick wheel" className={cn("absolute flex-col gap-0 opacity-90 transition-[scale,background-color,color,box-shadow] [--down:#0000] data-down:bg-tint! data-down:text-white! data-down:opacity-100 data-down:ring-10 data-down:ring-white/45", PLACES[3])} onClick={wheel.open}><img src={held} alt="" draggable={false} className="h-6.5 w-9 object-contain" /><span className="text-[0.6875rem] leading-none font-semibold">Items</span></Button>
      </div>
    </>
  );
};
