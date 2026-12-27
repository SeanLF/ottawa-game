import { cn } from "cn";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { past } from "../core/past";
import { purse } from "../purse";
import { money } from "../purse/rules.ts";
import { ease } from "./ease.ts";
import { Cue, Keys, Sf } from "./glyphs";
import { seenNow, STAYS, toneOf, type Way } from "./hud.ts";
import { sized } from "./map";
import { Card } from "./ui/card";
import { Progress } from "./ui/progress";
import { useView } from "./view";

const useWay = (part: "status" | "radio"): Way => useSyncExternalStore(ease.on, () => ease.get()[part]);
/** Whether a part of the screen shows now. `mark` is what it tells: each change of it shows the part for a while. */
export const useShown = (part: "status" | "radio", mark: unknown, stays: number, rests: boolean): boolean => {
  const way = useWay(part),
    peek = useView("wheel") !== null,
    last = useRef(mark),
    [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (last.current === mark) return;
    last.current = mark;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), stays * 1000);
    return () => clearTimeout(t);
  }, [mark, stays]);
  return seenNow(way, { since: fresh ? 0 : Infinity, stays, rests, peek });
};
const WHOLE = [100, 100] as const,
  FEW = 10;
/** What is left of something. A blow empties it at once, and what it took stays pale for a moment. */
const Left = ({ says, symbol, share, tone }: { says: string; symbol: string; share: number; tone: string }) => (
  <span
    role="img"
    aria-label={`${says}: ${Math.round(share * 100)} %`}
    className={cn(
      "flex h-5 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-black/60 pr-2 pl-1.5",
      share <= 0.25 && "animate-low motion-reduce:animate-none",
    )}
  >
    <Sf name={symbol} className="size-3.25 shrink-0 text-white" />
    <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/25">
      <i
        className="absolute inset-0 origin-left bg-white transition-transform delay-350 duration-600 ease-out"
        style={{ transform: `scaleX(${share})` }}
      />
      <i
        className="absolute inset-0 origin-left transition-[transform,background-color] duration-120"
        style={{ transform: `scaleX(${share})`, backgroundColor: tone }}
      />
    </span>
  </span>
);
const Bar = ({ className }: { className: string }) => {
  const now = useView("game"),
    [left, of] = now?.hearts ?? WHOLE,
    steel = now?.steel;
  if (of <= FEW)
    return (
      <div role="img" aria-label={`Health: ${left} of ${of}`} className={cn("flex gap-0.5", className)}>
        {Array.from({ length: of }, (_, n) => (
          <Sf key={n} name={n < left ? "heart.fill" : "heart"} className={cn("size-4", n < left && "text-[#ff453a]")} />
        ))}
      </div>
    );
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Left says="Health" symbol="heart.fill" share={left / of} tone={toneOf(left, of)} />
      {steel !== undefined && (
        <Left says="Vehicle" symbol="car.fill" share={steel / 100} tone={steel > 25 ? "#d5dbe3" : "#ff453a"} />
      )}
    </div>
  );
};
/** Along the lower edge of the map: how he is, and how much what he drives still takes. */
export const Life = ({ bare }: { bare: boolean }) => {
  const now = useView("game"),
    size = useView("map"),
    [left, of] = now?.hearts ?? WHOLE,
    way = useWay("status"),
    rests = left >= of && now?.steel === undefined && !now?.counts.length && !now?.leaves,
    shown = useShown("status", `${left} ${now?.steel ?? ""}`, STAYS.health, rests),
    away = size === "large" || !!now?.end || !!now?.drained || way === "never";
  const stands = shown && !away,
    peek = useView("wheel") !== null,
    stood = useRef(false),
    lifts = peek ? stood.current : stands;
  useEffect(() => {
    if (!peek) stood.current = stands;
  }, [peek, stands]);
  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--bars", lifts ? "1.625rem" : "0rem");
    style.setProperty("--life", stands ? "1.625rem" : "0rem");
    return () => {
      style.removeProperty("--bars");
      style.removeProperty("--life");
    };
  }, [lifts, stands]);
  return (
    <div
      data-map={size}
      aria-hidden={!stands}
      className={cn(
        sized,
        "info absolute right-3.5 bottom-3.5 h-5! transition-opacity duration-300 max-sm:bottom-(--foot) thumbs:right-auto! thumbs:bottom-auto! thumbs:left-3.5",
        bare ? "thumbs:top-3.5" : "thumbs:top-[calc(var(--h)+1.25rem)]",
        !stands ? "opacity-0" : peek && "opacity-0 thumbs:max-lg:opacity-100",
      )}
    >
      <Bar className="h-full" />
    </div>
  );
};
/** His money, under the menu: what he has, and what just came or went. While the wheel is open his health stands with it, for the wheel covers the map. */
export const Cash = () => {
  const has = useSyncExternalStore(purse.on, purse.get).money,
    was = useRef(has),
    [step, setStep] = useState(0),
    peek = useView("wheel") !== null,
    shown = useShown("status", has, STAYS.money, true),
    old = past();
  useEffect(() => {
    if (has === was.current) return;
    setStep(has - was.current);
    was.current = has;
  }, [has]);
  useEffect(() => {
    if (!shown) setStep(0);
  }, [shown]);
  return (
    <div
      aria-hidden={!shown}
      className={cn(
        "info pointer-events-none! absolute top-20 right-4 z-60 text-right text-xl leading-6 font-semibold tabular-nums transition-opacity duration-300",
        peek && "thumbs:max-lg:hidden",
        !shown && "opacity-0",
      )}
    >
      {has < 0 ? `You owe ${money(-has, old)}` : money(has, old)}
      {step !== 0 && (
        <span className={cn("block text-base leading-5", step > 0 ? "text-[#6ee787]" : "text-[#ff8a80]")}>
          {step > 0 ? "+" : "−"}
          {money(Math.abs(step), old)}
        </span>
      )}
      {shown && peek && <Bar className="mt-2 ml-auto w-44" />}
    </div>
  );
};
/** What he holds and what a round counts, large enough to read in a fight, and for a moment what the buttons do. */
export const Held = () => {
  const now = useView("game"),
    way = useWay("status"),
    device = useView("device"),
    glass = device === "touch",
    pad = device === "pad",
    busy = [useView("finding"), useView("telling"), useView("map") === "large", useView("radio").dial !== null].some(
      Boolean,
    ),
    counts = now?.counts ?? [],
    /** Beside a task they are buttons in its card. */ keys = glass || now?.task ? [] : (now?.keys ?? []);
  const capture = now?.capture;
  if (busy || way === "never" || now?.end || now?.drained || !(counts.length || keys.length)) return null;
  return (
    <div role="region" aria-label="Game" className="flex flex-col items-start gap-1.5">
      {counts.length > 0 && (
        <p className="flex items-baseline gap-3 rounded-full bg-card px-4 py-1.5 whitespace-nowrap tabular-nums shadow-lift">
          {counts.map((c) => (
            <span key={c.says} className="flex items-baseline gap-1.5">
              {c.tone && (
                <i aria-hidden className="size-2.5 self-center rounded-full" style={{ backgroundColor: c.tone }} />
              )}
              <b className="text-lg leading-6 font-semibold">{c.value}</b>
              {c.more !== undefined && <span className="text-sm text-muted-foreground">/ {c.more}</span>}
              <span className="text-sm text-muted-foreground">{c.says}</span>
            </span>
          ))}
        </p>
      )}
      {capture && (
        <div className="info w-56 space-y-1 pl-1 text-sm font-semibold">
          <p>
            {`Flag ${capture.place} of ${capture.total}`} · {capture.name}
          </p>
          <Progress
            aria-label="Flag capture"
            value={capture.share}
            style={{ "--tone": capture.tone ?? "#fff" } as CSSProperties}
            className="**:data-[slot=progress-indicator]:bg-(--tone) **:data-[slot=progress-track]:bg-white/30"
          />
        </div>
      )}
      {keys.length > 0 && (
        <Card className="pointer-events-none flex-row items-center gap-3 rounded-full px-4 py-2 shadow-lift ring-0">
          {keys.map((k) => (
            <span key={k.action} className="flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
              {pad ? <Cue action={k.action} /> : <Keys action={k.action} />}
              {k.says}
            </span>
          ))}
        </Card>
      )}
    </div>
  );
};
/** Bottom left: the news on top, then what he holds, then the music. One stack, so nothing leaves a hole. */
export const Corner = ({ away, children }: { away: boolean; children: ReactNode }) => (
  <div
    className={cn(
      "pointer-events-none! absolute bottom-3.5 left-3.5 z-10 flex flex-col items-start *:pointer-events-auto max-sm:bottom-24 thumbs:top-[calc(anchor(--where_bottom,11.5rem)+.75rem)] thumbs:bottom-auto! thumbs:low:top-3.5! thumbs:low:left-41",
      away && "invisible",
    )}
  >
    {children}
  </div>
);
