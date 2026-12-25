import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { past } from "../past";
import { purse } from "../purse";
import { money } from "../purse/rules.ts";
import { ease } from "./ease.ts";
import { Keys } from "./glyphs";
import { seenNow, STAYS, toneOf, type Way } from "./hud.ts";
import { Card } from "./ui/card";
import { useView } from "./view";

const useWay = (part: "status" | "radio"): Way => useSyncExternalStore(ease.on, () => ease.get()[part]);
/** Whether a part of the screen shows now. `mark` is what it tells: each change of it shows the part for a while. */
export const useShown = (part: "status" | "radio", mark: unknown, stays: number, rests: boolean): boolean => {
  const way = useWay(part), peek = useView("wheel") !== null, last = useRef(mark), [fresh, setFresh] = useState(false);
  useEffect(() => { if (last.current === mark) return; last.current = mark; setFresh(true); const t = setTimeout(() => setFresh(false), stays * 1000); return () => clearTimeout(t); }, [mark, stays]);
  return seenNow(way, { since: fresh ? 0 : Infinity, stays, rests, peek });
};
const WHOLE = [5, 5] as const;
const Bar = ({ className }: { className: string }) => {
  const [left, of] = useView("game")?.hearts ?? WHOLE;
  return (
    <div role="img" aria-label={`Health: ${left} of ${of}`} className={cn("pointer-events-none flex gap-0.5 bg-black/55 p-0.75", className)}>
      {Array.from({ length: of }, (_, n) => <i key={n} className="h-1.25 flex-1 rounded-full bg-white/25 transition-colors duration-200" style={n < left ? { backgroundColor: toneOf(left, of) } : undefined} />)}
    </div>
  );
};
/** His money, under the menu: what he has, and what just came or went. While the wheel is open his health stands with it, for the wheel covers the map. */
const Purse = () => {
  const has = useSyncExternalStore(purse.on, purse.get).money, was = useRef(has), [step, setStep] = useState(0), peek = useView("wheel") !== null, shown = useShown("status", has, STAYS.money, true), old = past();
  useEffect(() => { if (has === was.current) return; setStep(has - was.current); was.current = has; }, [has]);
  useEffect(() => { if (!shown) setStep(0); }, [shown]);
  return (
    <div aria-hidden={!shown} className={cn("info pointer-events-none! absolute top-20 right-4 z-60 text-right text-xl leading-6 font-semibold tabular-nums transition-opacity duration-300", !shown && "opacity-0")}>
      {has < 0 ? `You owe ${money(-has, old)}` : money(has, old)}
      {step !== 0 && <span className={cn("block text-base leading-5", step > 0 ? "text-[#6ee787]" : "text-[#ff8a80]")}>{step > 0 ? "+" : "−"}{money(Math.abs(step), old)}</span>}
      {shown && peek && <Bar className="mt-2 ml-auto w-40 rounded-full" />}
    </div>
  );
};
export const Cash = () => <><Purse /><Tally /></>;
/** What he owes for so far: it grows while they are after him, and names what came last. */
const Tally = () => {
  const bill = useView("game")?.bill, sum = bill?.sum ?? 0, way = useWay("status"), fresh = useShown("status", sum, STAYS.money, true), old = past();
  return sum > 0 && way !== "never" ? (
    <div role="status" className="info pointer-events-none! absolute top-34 right-4 z-10 text-right leading-5 font-semibold tabular-nums">
      <p className="text-base text-[#ffb4ab]">{`Bill ${money(sum, old)}`}</p>
      <p className={cn("text-sm font-medium transition-opacity duration-300", !fresh && "opacity-0")}>{bill?.last}</p>
    </div>
  ) : null;
};
const Count = ({ says, value, tone }: { says: string; value: string | number; tone?: string }) => (
  <span role="img" aria-label={`${says}: ${value}`} className="flex items-center gap-1 text-[0.8125rem]">{tone && <i aria-hidden className="size-2.5 rounded-full transition-colors duration-200" style={{ backgroundColor: tone }} />}<span className="font-normal text-muted-foreground">{says}</span>{value}</span>
);
/** How he is, beside what he drives and what he holds, and what a round counts. */
export const Held = () => {
  const now = useView("game"), [left, of] = now?.hearts ?? WHOLE, way = useWay("status"), hurt = useShown("status", left, STAYS.health, left >= of), busy = [useView("finding"), useView("telling"), useView("map") === "large"].some(Boolean), counts = now?.counts ?? [];
  if (busy || way === "never" || now?.end || now?.drained || !(hurt || counts.length || now?.keys?.length)) return null;
  return (
    <Card role="region" aria-label="Game" className="pointer-events-none flex-row items-center gap-3 rounded-[10px] px-3 py-2 font-semibold tabular-nums shadow-lift ring-0">
      <Count says="Health" value={Math.round(left / of * 100)} tone={toneOf(left, of)} />
      {counts.map((c) => <Count key={c.says} {...c} />)}
      {now?.keys?.map((k) => <span key={k.action} className="flex items-center gap-1 text-[0.8125rem] font-normal text-muted-foreground"><Keys action={k.action} />{k.says}</span>)}
    </Card>
  );
};
/** Bottom left: the news on top, then what he holds, then the music. One stack, so nothing leaves a hole. */
export const Corner = ({ away, children }: { away: boolean; children: ReactNode }) => <div className={cn("pointer-events-none! absolute bottom-3.5 left-3.5 z-10 flex flex-col items-start *:pointer-events-auto max-sm:bottom-24", away && "invisible")}>{children}</div>;
