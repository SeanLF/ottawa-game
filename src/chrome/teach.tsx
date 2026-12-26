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
import { hush, useView } from "./view";
import { Button } from "./ui/button";

const Words = ({ says }: { says: string }) => <>{partsOf(say(says)).map((p, n) => (p.kind === "text" ? <span key={n}>{p.name}</span> : <Slot key={n} action={p.name} side={p.side} />))}</>;
const pill = "flex min-h-8 max-w-full flex-wrap justify-center items-center gap-2 rounded-lg bg-card py-1 pr-3 pl-2.5 font-medium shadow-lift transition-opacity duration-200 ease-sheet";
/** The guide stands at the left on a large window and beside the map on a narrow touch screen. */
const Shows = ({ hint: { title, way, says, slow, yes, step }, upright, pad, skip }: { hint: Hint; upright: boolean; pad: boolean; skip: () => void }) => (
  <Card role="region" aria-label="Guide" className={cn("pointer-events-auto max-w-[calc(100vw-1.75rem)] w-100 thumbs:max-sm:portrait:w-[min(14rem,calc(100vw-10.5rem))] thumbs:max-sm:portrait:flex-col bg-popover low:w-84 thumbs:low:w-74 flex-row items-stretch gap-3 rounded-3xl p-4 shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0 max-sm:rounded-2xl low:rounded-2xl max-sm:p-3 low:p-3", upright && "lg:w-76 lg:flex-col")}>
    {way && <Drawing way={way} slow={slow} yes={yes} className={cn("h-26 w-38 shrink-0 thumbs:max-sm:portrait:h-18 thumbs:max-sm:portrait:w-full max-sm:h-24 low:h-24 max-sm:w-34 low:w-34 thumbs:low:h-19 thumbs:low:w-27", !pad && "overflow-hidden rounded-2xl bg-muted dark:bg-white/14", upright && "lg:h-40 lg:w-full")} />}
    <div className="flex min-w-0 flex-1 flex-col">
      <div aria-live="polite">
        <h2 className="flex items-center gap-2 text-lg leading-6 font-semibold tracking-tight max-sm:text-[1.0625rem] low:text-[1.0625rem]">{yes ? <><Sf name="checkmark" className="size-5 text-[#30a852]" />That's it</> : title}</h2>
        <p className={cn("mt-1 text-sm leading-5.5 text-pretty transition-opacity duration-200 max-sm:mt-0.5 low:mt-0.5", yes && "opacity-45")}><Words says={says} /></p>
      </div>
      <div className="mt-auto flex items-center justify-between pt-2">
        {step ? <span role="img" aria-label={`Step ${step[0] + 1} of ${step[1]}`} className="flex gap-1.5">{Array.from({ length: step[1] }, (_, n) => <i key={n} className={cn("size-2 rounded-full max-sm:size-1.5 low:size-1.5", n < step[0] || (yes && n === step[0]) ? "bg-foreground/70" : n === step[0] ? "bg-ring" : "bg-foreground/20")} />)}</span> : <span />}
        <Act action="close" variant="ghost" size="sm" onClick={skip} className={cn("-mr-2 text-sm text-muted-foreground touch:h-10 thumbs:low:-my-1.5", yes && "invisible")}>Skip</Act>
      </div>
    </div>
  </Card>
);
/** One thing at a time, at the foot of the picture: what a key does here, or how to do what he has not managed yet. */
export const Guide = ({ lesson }: { lesson: Lesson }) => {
  const device = useView("device"), sizing = useView("sizing"), glass = device === "touch", pad = device === "pad", board = !!useView("game")?.hearts, hint = useView("hint"), told = useView("told"), { symbol, says, action, other, accept } = useView("notice"), busy = [useView("finding"), useView("telling"), useView("map") === "large", useView("sheet") !== "none", sizing].some(Boolean), card = hint && !hint.small && !busy;
  const near = useView("map") === "near";
  return (
    <div className={cn("pointer-events-none! absolute left-1/2 flex w-max max-w-full -translate-x-1/2 flex-col-reverse items-center gap-2 top-19.5",
      glass && "low:top-auto low:bottom-3.5 low:flex-col",
      glass && card && "max-lg:portrait:left-auto max-lg:portrait:right-3.5 max-lg:portrait:translate-x-0 max-sm:portrait:top-17",
      glass && !card && "slim:top-auto slim:bottom-60",
      board && glass && !card && "md:top-auto md:bottom-24",
      !glass && "low:top-3.5 low:left-3.5 low:translate-x-0 low:items-start",
      !glass && !card && ["lg:top-auto lg:bottom-(--foot) lg:flex-col max-[100rem]:lg:bottom-19", near ? "lg:max-w-[calc(100%-44rem)]" : "lg:max-w-[calc(100%-29.5rem)]"],
      !glass && card && "lg:top-auto lg:bottom-32 lg:left-6 lg:translate-x-0 lg:flex-col lg:items-start lg:max-w-76")}>
      {accept && told && !busy && <div role="status" className={cn(pill, "pointer-events-auto flex-wrap justify-center")}>
        <span>{say(says)}</span>
        <Button variant="secondary" size="sm" onClick={() => { hush(); accept(); }}>Use Automatic</Button>
        <Button variant="ghost" size="sm" onClick={hush}>Keep my setting</Button>
      </div>}
      {!accept && <p role="status" onClick={glass && told && action ? () => { input.finger(action, true); input.finger(action, false); } : undefined} className={cn(pill, "touch:min-h-12 touch:px-5 touch:text-base", glass && told && action && "pointer-events-auto", (!told || (card && action) || (sizing && !action)) && "hidden")}>{symbol && <Sf name={symbol} className="size-5" />}{action && <Slot action={action} />}{says}{other && <><span className="w-1" /><Slot action={other.action} />{other.says}</>}</p>}
      {hint?.small && !busy && <p role="status" className={cn(pill, "starting:opacity-0")}>{hint.title && <b className="font-semibold">{hint.title}</b>}<span className="flex flex-wrap items-center justify-center gap-x-1.5"><Words says={hint.says} /></span></p>}
      <Sizing />
      {card && <Shows hint={hint} upright={!glass} pad={pad} skip={() => lesson.skip()} />}
    </div>
  );
};
