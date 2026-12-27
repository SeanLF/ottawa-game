import { cn } from "cn";
import { type PointerEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { input } from "../core/controls";
import { me } from "../core/core";
import { sky } from "../fly/sky.ts";
import { jet } from "../planes/jet.ts";
import { calls } from "../player/calls.ts";
import { crouched } from "../player/crouch.ts";
import { type Ride, rows } from "../player/move.ts";
import { world } from "../core/world";
import { slotsOf, wheel } from "../wheel";
import { pictureOf } from "../wheel/pictures";
import { Sf } from "./glyphs";
import { Button } from "./ui/button";
import { offered } from "../seats/places.ts";
import { say } from "../shell/words.ts";
import { type Notice, reach, see, useFrame, useView } from "./view";

const REACH = 40,
  EDGE = 1.35;
const taken = (e: PointerEvent<HTMLElement>) => {
  e.currentTarget.setPointerCapture(e.pointerId);
};
/** The stick stands where his thumb comes down. Pushed over its edge he runs, or whatever he rides goes faster. */
const Stick = () => {
  const base = useRef<HTMLDivElement>(null),
    knob = useRef<HTMLElement>(null),
    from = useRef<[number, number] | null>(null);
  const show = (x: number, y: number, far: boolean) => {
    if (knob.current) knob.current.style.translate = `${x * REACH}px ${-y * REACH}px`;
    base.current?.toggleAttribute("data-far", far);
  };
  const moves = (e: PointerEvent) => {
    if (!from.current) return;
    const x = (e.clientX - from.current[0]) / REACH,
      y = (from.current[1] - e.clientY) / REACH,
      far = Math.hypot(x, y),
      k = 1 / Math.max(1, far);
    input.thumb([x * k, y * k], far > EDGE);
    show(x * k, y * k, far > EDGE);
  };
  const lets = () => {
    from.current = null;
    base.current?.removeAttribute("data-on");
    input.thumb([0, 0], false);
    show(0, 0, false);
    if (base.current) base.current.style.translate = "";
  };
  return (
    <div
      className="absolute bottom-0 left-0 h-[58%] w-[36%] touch-none"
      onPointerDown={(e) => {
        const r = base.current?.getBoundingClientRect();
        if (from.current || !r || !base.current) return;
        taken(e);
        from.current = [e.clientX, e.clientY];
        base.current.toggleAttribute("data-on", true);
        base.current.style.translate = `${e.clientX - r.left - r.width / 2}px ${e.clientY - r.top - r.height / 2}px`;
        moves(e);
      }}
      onPointerMove={moves}
      onPointerUp={lets}
      onPointerCancel={lets}
    >
      <div
        ref={base}
        className="group absolute bottom-6 left-6 grid size-24 place-items-center rounded-full border-2 border-white/45 bg-black/22 transition-colors duration-100 data-far:border-white data-on:border-white/80 data-on:bg-black/40"
      >
        <i ref={knob} className="size-10.5 rounded-full bg-white/90 shadow-lift" />
      </div>
    </div>
  );
};
/** From the thumb outward: what he needs most lies under it, the rest in a ring around it. */
const PLACES = [
    "right-0 bottom-0 size-16!",
    "right-18 bottom-0 size-13!",
    "right-14.5 bottom-14.5 size-13!",
    "right-1.5 bottom-18 size-13!",
    "right-33 bottom-0 size-13!",
    "right-29 bottom-14.5 size-13!",
  ] as const,
  IDLE = 3000;
/** His thumbs have rested for a while: what lies on the glass steps back, and the city shows. */
const useIdle = (): boolean => {
  const [idle, rest] = useState(false);
  useEffect(() => {
    let t = 0;
    const held = new Set<number>(),
      wakes = (e?: globalThis.PointerEvent) => {
        if (e?.type === "pointerdown") held.add(e.pointerId);
        else if (e) held.delete(e.pointerId);
        clearTimeout(t);
        rest(false);
        if (!held.size) t = window.setTimeout(() => rest(true), IDLE);
      };
    wakes();
    addEventListener("pointerdown", wakes, true);
    addEventListener("pointerup", wakes, true);
    addEventListener("pointercancel", wakes, true);
    return () => {
      clearTimeout(t);
      removeEventListener("pointerdown", wakes, true);
      removeEventListener("pointerup", wakes, true);
      removeEventListener("pointercancel", wakes, true);
    };
  }, []);
  return idle;
};
interface Key {
  action: string;
  says: string;
  symbol: string /** One press, however long the finger stays: what holding the key would open has its own button here. */;
  once?: boolean /** There is something for it right now. */;
  calls?: boolean /** What he holds, where a picture says more than a symbol. */;
  picture?: string | undefined /** One tap takes him off the ground, as the wheel does. */;
  lifts?: boolean;
}
const Push = ({
  action,
  says,
  symbol,
  once = false,
  calls = false,
  picture,
  lifts = false,
  place,
}: Key & { place: string }) => {
  const down = useRef(false),
    lets = () => {
      if (down.current) input.finger(action, false);
      down.current = false;
    };
  /** A button that goes away under his thumb never hears that he let go. */
  useEffect(
    () => () => {
      if (down.current) input.finger(action, false);
      down.current = false;
    },
    [action],
  );
  return (
    <Button
      variant="pill"
      size="round"
      aria-label={says}
      className={cn(
        "absolute touch-none flex-col gap-0.5 opacity-90 transition-[scale,background-color,color,box-shadow] [--down:#0000] data-down:bg-tint! data-down:text-white! data-down:opacity-100 data-down:ring-10 data-down:ring-white/45",
        calls && "bg-tint! text-white! opacity-100",
        place,
      )}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        taken(e);
        down.current = true;
        if (lifts) sky.asks = "up";
        input.finger(action, true);
        if (once) lets();
      }}
      onPointerUp={lets}
      onPointerCancel={lets}
    >
      {picture ? (
        <img src={picture} alt="" draggable={false} className="h-7 w-11 object-contain" />
      ) : (
        <Sf name={symbol} className="size-5" />
      )}
      <span className="text-[0.6875rem] leading-none font-semibold">{says}</span>
    </Button>
  );
};
const UP: Key = { action: "rise", says: "Up", symbol: "arrowshape.up.fill" },
  DOWN: Key = { action: "sink", says: "Down", symbol: "arrowshape.down.fill" },
  FLY: Key = { action: "rise", says: "Fly", symbol: "bird.fill", lifts: true },
  FIRE: Key = { action: "fire", says: "Fire", symbol: "scope" },
  HORN: Key = { action: "signal", says: "Horn", symbol: "speaker.wave.2.fill" },
  OFF: Key = { action: "board", says: "Get off", symbol: "figure.walk", once: true },
  BRAKE: Key = { action: "jump", says: "Brake", symbol: "hand.raised.fill" };
const CROUCH: Key = { action: "crouch", says: "Crouch", symbol: "arrow.down.to.line" };
const THROW: Key = { action: "throw", says: "Throw", symbol: "flame.fill", once: true };
const HOP: Key = { action: "jump", says: "Jump", symbol: "arrowshape.up.fill", once: true };
/** What he wears on his feet: nobody gets off his skates, and nobody has a horn on them. */
const WORN = new Set<Ride>(["skates", "inline", "skis"]);
/** Nothing is fired with a finger. */
const PEW: Key = { action: "fire", says: "Pew", symbol: "hand.tap" };
const LOAD: Key = { action: "arms", says: "Reload", symbol: "arrow.counterclockwise", once: true };
/** What he can do here, in words, at the foot of the picture between his thumbs: it says what happens and is what he presses. */
const Deed = ({ action, says }: { action: string; says: string }) => (
  <Button
    variant="pill"
    className="h-auto min-h-12 max-w-60 touch-none rounded-3xl px-5 py-2 text-base leading-5 font-semibold text-balance whitespace-normal transition-[scale,background-color] [--down:#0000]"
    onContextMenu={(e) => e.preventDefault()}
    onPointerDown={() => {
      input.finger(action, true);
      input.finger(action, false);
    }}
  >
    {says}
  </Button>
);
type Keys = readonly (Key | undefined)[];
/** The buttons of the moment, by their places. On foot each has a place of its own, so nothing moves under his thumb when another comes or goes. What he holds is on the button that fires it. "Up" stands where "Fly" was. The hand is there only while there is something for it, or a gun to load. Nobody ducks behind a finger gun. */
const keysOf = (now: {
  ride: Ride;
  high: boolean;
  inside: boolean;
  armed: boolean;
  joke: boolean;
  throws: boolean;
  picture: string | undefined;
  horn: boolean;
  near: boolean;
  low: boolean;
}): Keys => {
  const gun = now.armed && !now.joke,
    fire = now.armed ? { ...(now.joke ? PEW : FIRE), picture: now.picture } : undefined,
    load = gun && !now.near ? LOAD : undefined;
  if (now.ride !== "walk") {
    const own = rows[now.ride],
      horn = now.horn ? { ...HORN, says: calls[now.ride]?.act ?? HORN.says } : undefined,
      off = WORN.has(now.ride) ? { ...OFF, says: "Walk" } : OFF;
    return (own.engine || own.motor ? [fire, BRAKE, off, horn] : [fire, horn, off, HOP]).filter(
      (key) => key !== undefined,
    );
  }
  if (now.high) return [fire ?? DOWN, UP, load, fire && DOWN];
  const flies = !now.inside && !now.throws,
    jumps = flies && HOP;
  return [
    fire ?? (jumps || undefined),
    flies ? FLY : now.inside ? undefined : HOP,
    load,
    gun ? { ...CROUCH, calls: now.low } : (fire && jumps) || undefined,
    now.throws ? THROW : (gun && jumps) || undefined,
  ];
};
/** Metres that he may step away from what offered itself. */
const NEAR = 4,
  /** Something is here that nobody has put into words. */ HERE = { says: "Use", action: "arms" },
  /** What stays offered as long as he stands there. */ STAYS = new Set(["arms", "board"]);
/** For a screen without keys: his left thumb walks, his right one has what the moment needs. */
export const Glass = () => {
  const lobs = useView("game")?.counts.some(({ says }) => says.startsWith("grenade")) ?? false;
  const device = useView("device"),
    keys = useView("keys"),
    hand = useView("hand"),
    notice = useView("notice"),
    told = useView("told"),
    ride = useSyncExternalStore(world.on, () => world.get().ride),
    [air, setAir] = useState({ high: false, inside: false, low: false, near: false }),
    spot = useRef<[number, number] | null>(null),
    deed = useRef<Pick<Notice, "says" | "action" | "other">>(HERE),
    rests = [
      useView("wheel") !== null,
      useView("finding"),
      useView("telling"),
      useView("sizing"),
      useView("map") === "large",
      useView("sheet") !== "none",
    ].some(Boolean);
  const idle = useIdle();
  useFrame(() => {
    const high = sky.up || jet.now !== null,
      inside = me.indoors !== null,
      low = crouched().down;
    if (see("told") && STAYS.has(see("notice").action ?? "")) {
      spot.current = [me.x, me.y];
      deed.current = see("notice");
    } else if (spot.current && (!reach.on || Math.hypot(me.x - spot.current[0], me.y - spot.current[1]) > NEAR))
      spot.current = null;
    const near =
      spot.current !== null ||
      offered.now ||
      offered.seated ||
      offered.carried ||
      offered.within ||
      world.get().game !== "none";
    if (!near) deed.current = HERE;
    if (high !== air.high || inside !== air.inside || low !== air.low || near !== air.near)
      setAir({ high, inside, low, near });
  });
  if (device !== "touch" || rests) return null;
  const has = (action: string) => keys.some((c) => c.action === action),
    held = pictureOf(hand === "empty" ? (slotsOf(0).find((s) => s.hand && s.hand !== "empty")?.id ?? "hands") : hand);
  const [first, second, third, fourth, fifth] = keysOf({
      ride,
      ...air,
      armed: has("fire"),
      joke: hand === "fingergun",
      throws: has("throw") && lobs,
      picture: held,
      horn: has("signal"),
    }),
    fresh = told && notice.action !== undefined,
    { says, action = "arms", other } = fresh ? notice : deed.current,
    all = [first, second, third, undefined, fourth, fifth],
    /** On a ride he has a button of its own to get off. */ here = fresh
      ? !all.some((key) => key?.says === says)
      : air.near && ride === "walk";
  return (
    <>
      <div
        className={cn(
          "contents *:transition-opacity *:duration-500",
          idle && !fresh && !all.some((key) => key?.calls) && "*:opacity-70",
        )}
      >
        <Stick />
        {here && (
          <div className="pointer-events-none! absolute bottom-60 left-1/2 flex w-max -translate-x-1/2 flex-col-reverse items-center gap-2 low:bottom-3.5 low:flex-row md:bottom-6 *:pointer-events-auto">
            <Deed action={action} says={say(says)} />
            {other && <Deed action={other.action} says={say(other.says)} />}
          </div>
        )}
        <div className="pointer-events-none! absolute right-5 bottom-5 size-52 *:pointer-events-auto touch-none">
          {all.map((key, n) => key && <Push key={key.action} {...key} place={PLACES[n]} />)}
          <Button
            variant="pill"
            size="round"
            aria-label="Quick wheel"
            className={cn(
              "absolute flex-col gap-0.5 opacity-90 transition-[scale,background-color,color,box-shadow] [--down:#0000] data-down:bg-tint! data-down:text-white! data-down:opacity-100 data-down:ring-10 data-down:ring-white/45",
              PLACES[3],
            )}
            onClick={wheel.open}
          >
            <Sf name="backpack.fill" className="size-5" />
            <span className="text-[0.6875rem] leading-none font-semibold">Items</span>
          </Button>
        </div>
      </div>
    </>
  );
};
