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
/** On a large window it stands upright at the left, so that he sees himself do it; on a small or a touch screen it lies at the foot. */
const Shows = ({ hint: { title, way, says, slow, yes, step }, upright, pad, skip }: { hint: Hint; upright: boolean; pad: boolean; skip: () => void }) => (
  <Card role="region" aria-label="Guide" className={cn("pointer-events-auto max-w-[calc(100vw-1.75rem)] w-152 bg-popover low:w-84 thumbs:low:w-74 thumbs:md:portrait:w-100 thumbs:lg:w-100 flex-row items-stretch gap-5 rounded-3xl p-4 shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0 max-sm:gap-3 low:gap-3 max-sm:rounded-2xl low:rounded-2xl max-sm:p-3 low:p-3", upright && "lg:w-112 lg:flex-col lg:gap-4 lg:p-5")}>
    {way && <Drawing way={way} slow={slow} yes={yes} className={cn("h-48 w-70 shrink-0 max-sm:h-24 low:h-24 max-sm:w-34 low:w-34 thumbs:low:h-19 thumbs:low:w-27", !upright && "thumbs:md:portrait:h-26 thumbs:md:portrait:w-38 thumbs:lg:h-26 thumbs:lg:w-38", !pad && "overflow-hidden rounded-2xl bg-muted dark:bg-white/14", upright && (pad ? "lg:aspect-[1534/1066] lg:h-auto lg:w-full" : "lg:h-60 lg:w-full"))} />}
    <div className="flex min-w-0 flex-1 flex-col pt-1.5 max-sm:pt-0 low:pt-0">
      <div aria-live="polite" className={cn(upright && "lg:min-h-24")}>
        <h2 className="flex items-center gap-2 text-2xl leading-8 font-semibold tracking-tight max-sm:text-[1.0625rem] low:text-[1.0625rem] max-sm:leading-6 low:leading-6">{yes ? <><Sf name="checkmark" className="size-5 text-[#30a852]" />That's it</> : title}</h2>
        <p className={cn("mt-1 text-lg leading-7 text-pretty transition-opacity duration-200 max-sm:mt-0.5 low:mt-0.5 max-sm:text-[.9375rem] low:text-[.9375rem] max-sm:leading-5.5 low:leading-5.5", yes && "opacity-45")}><Words says={says} /></p>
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
  const foot = "pointer-events-none! absolute bottom-(--foot) left-1/2 -translate-x-1/2", lies = "slim:top-19.5 slim:bottom-auto low:top-3.5 low:bottom-auto low:left-3.5 low:translate-x-0";
  const near = useView("map") === "near";
  return (<>
    <div className={cn("pointer-events-none! absolute bottom-(--foot) left-1/2 flex w-max max-w-full -translate-x-1/2 flex-col items-center gap-2 slim:top-19.5 slim:bottom-auto slim:flex-col-reverse low:top-3.5 low:bottom-auto low:left-3.5 low:translate-x-0 low:flex-col-reverse low:items-start thumbs:max-lg:bottom-60 thumbs:low:top-auto! thumbs:low:bottom-3.5! thumbs:low:left-1/2! thumbs:low:-translate-x-1/2! thumbs:low:flex-col! thumbs:low:items-center!", !glass && ["max-lg:top-19.5 max-lg:bottom-auto max-lg:flex-col-reverse max-[100rem]:lg:bottom-19", near ? "lg:max-w-[calc(100%-44rem)]" : "lg:max-w-[calc(100%-29.5rem)]"], glass && "md:portrait:top-19.5 md:portrait:bottom-auto md:portrait:flex-col-reverse lg:top-19.5 lg:bottom-auto lg:flex-col-reverse", board && glass && "[@media(min-width:48rem)_and_(max-width:75rem)_and_(min-height:501px)]:bottom-24")}>
      {accept && told && !busy && <div role="status" className={cn(pill, "pointer-events-auto flex-wrap justify-center")}>
        <span>{say(says)}</span>
        <Button variant="secondary" size="sm" onClick={() => { hush(); accept(); }}>Use Automatic</Button>
        <Button variant="ghost" size="sm" onClick={hush}>Keep my setting</Button>
      </div>}
      {!accept && <p role="status" onClick={glass && told && action ? () => { input.finger(action, true); input.finger(action, false); } : undefined} className={cn(pill, "touch:min-h-12 touch:px-5 touch:text-base", glass && told && action && "pointer-events-auto", (!told || (card && action) || (sizing && !action)) && "opacity-0")}>{symbol && <Sf name={symbol} className="size-5" />}{action && <Slot action={action} />}{says}{other && <><span className="w-1" /><Slot action={other.action} />{other.says}</>}</p>}
      {hint?.small && !busy && <p role="status" className={cn(pill, "starting:opacity-0")}>{hint.title && <b className="font-semibold">{hint.title}</b>}<span className="flex flex-wrap items-center justify-center gap-x-1.5"><Words says={hint.says} /></span></p>}
      <Sizing />
      {card && glass && <Shows hint={hint} upright={false} pad={false} skip={() => lesson.skip()} />}
    </div>
    {card && !glass && <div className={cn(foot, lies, "max-lg:top-19.5 max-lg:bottom-auto w-max max-w-full lg:bottom-24 lg:left-6 lg:translate-x-0")}><Shows hint={hint} upright pad={pad} skip={() => lesson.skip()} /></div>}
  </>);
};
