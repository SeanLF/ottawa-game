import { say } from "../shell/words.ts";
import { Act } from "./act";
import { cn } from "cn";
import { Drawing } from "./drawings";
import { Sf, Slot } from "./glyphs";
import { type Hint, partsOf } from "./guide.ts";
import type { Lesson } from "./lesson";
import { Sizing } from "./sizing";
import { Card } from "./ui/card";
import { input } from "../controls";
import { useView } from "./view";

const Words = ({ says }: { says: string }) => <>{partsOf(say(says)).map((p, n) => (p.kind === "text" ? <span key={n}>{p.name}</span> : <Slot key={n} action={p.name} side={p.side} />))}</>;
const pill = "flex min-h-8 items-center gap-2 rounded-lg bg-card py-1 pr-3 pl-2.5 font-medium shadow-lift transition-opacity duration-200 ease-sheet";
const Shows = ({ hint: { title, way, says, slow, yes, step }, skip }: { hint: Hint; skip: () => void }) => (
  <Card role="region" aria-label="Guide" className="pointer-events-auto w-124 max-w-[calc(100vw-1.75rem)] flex-row items-center gap-4 rounded-2xl p-3 pr-4 shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0">
    {way && <Drawing way={way} slow={slow} yes={yes} className="h-33 w-48 shrink-0 overflow-hidden rounded-xl bg-muted max-sm:h-24 max-sm:w-34 dark:bg-white/14" />}
    <div className="flex min-h-33 min-w-0 flex-1 flex-col py-0.5 max-sm:min-h-24">
      <div aria-live="polite">
        <h2 className="flex items-center gap-1.5 text-[1.0625rem] leading-6 font-semibold">{yes ? <><Sf name="checkmark" className="size-4 text-[#30a852]" />That's it</> : title}</h2>
        <p className={cn("mt-0.5 text-[0.9375rem] leading-5.5 text-pretty transition-opacity duration-200", yes && "opacity-45")}><Words says={says} /></p>
      </div>
      <div className="mt-auto flex items-center justify-between pt-1.5">
        {step ? <span role="img" aria-label={`Step ${step[0] + 1} of ${step[1]}`} className="flex gap-1.5">{Array.from({ length: step[1] }, (_, n) => <i key={n} className={cn("size-1.5 rounded-full", n < step[0] || (yes && n === step[0]) ? "bg-foreground/70" : n === step[0] ? "bg-ring" : "bg-foreground/20")} />)}</span> : <span />}
        <Act action="close" variant="ghost" size="sm" onClick={skip} className={cn("-mr-2 gap-1.5 text-sm text-muted-foreground touch:h-10", yes && "invisible")}>Skip</Act>
      </div>
    </div>
  </Card>
);
/** One thing at a time, at the foot of the picture: what a key does here, or how to do what he has not managed yet. */
export const Guide = ({ lesson }: { lesson: Lesson }) => {
  const glass = useView("device") === "touch", board = !!useView("game")?.hearts, hint = useView("hint"), told = useView("told"), { symbol, says, action, other } = useView("notice"), busy = [useView("finding"), useView("telling"), useView("map") === "large", useView("sheet") !== "none", useView("sizing")].some(Boolean), card = hint && !hint.small && !busy;
  return (
    <div className={cn("pointer-events-none! absolute bottom-(--foot) left-1/2 flex w-max max-w-full -translate-x-1/2 flex-col items-center gap-2 slim:top-19.5 slim:bottom-auto slim:flex-col-reverse low:top-3.5 low:bottom-auto low:left-3.5 low:translate-x-0 low:flex-col-reverse low:items-start touch:max-lg:bottom-60", board && "[@media(min-width:48rem)_and_(max-width:75rem)_and_(min-height:501px)]:bottom-24")}>
      <p role="status" onClick={glass && told && action ? () => { input.finger(action, true); input.finger(action, false); } : undefined} className={cn(pill, "touch:min-h-12 touch:px-5 touch:text-base", glass && told && action && "pointer-events-auto", (!told || (card && action)) && "opacity-0")}>{symbol && <Sf name={symbol} className="size-5" />}{action && <Slot action={action} />}{says}{other && <><span className="w-1" /><Slot action={other.action} />{other.says}</>}</p>
      {hint?.small && !busy && <p role="status" className={cn(pill, "starting:opacity-0")}>{hint.title && <b className="font-semibold">{hint.title}</b>}<span className="flex items-center gap-1.5"><Words says={hint.says} /></span></p>}
      <Sizing />
      {card && <Shows hint={hint} skip={() => lesson.skip()} />}
    </div>
  );
};
