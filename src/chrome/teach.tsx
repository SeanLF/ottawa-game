import { say } from "../shell/words.ts";
import { Act } from "./act";
import { cn } from "cn";
import { Drawing } from "./drawings";
import { Sf, Slot } from "./glyphs";
import { type Hint, partsOf } from "./guide.ts";
import type { Lesson } from "./lesson";
import { Sizing } from "./sizing";
import { Card } from "./ui/card";
import { input } from "../core/controls";
import { hush, useView } from "./view";
import { Button } from "./ui/button";

const Words = ({ says }: { says: string }) => (
  <>
    {partsOf(say(says)).map((p, n) =>
      p.kind === "text" ? <span key={n}>{p.name}</span> : <Slot key={n} action={p.name} side={p.side} />,
    )}
  </>
);
const pill =
  "flex min-h-8 max-w-full flex-wrap justify-center items-center gap-2 rounded-3xl bg-card py-1 pr-4 pl-3 font-medium shadow-lift transition-opacity duration-200 ease-sheet";
/** The guide stands at the left on a large window and beside the map on a narrow touch screen. */
const Shows = ({
  hint: { title, way, says, slow, yes, step },
  upright,
  skip,
}: {
  hint: Hint;
  upright: boolean;
  skip: () => void;
}) => (
  <Card
    role="region"
    aria-label="Guide"
    className={cn(
      "pointer-events-auto w-max max-w-[min(23rem,calc(100vw-1.75rem))] thumbs:max-sm:portrait:max-w-[calc(100vw-11rem)] flex-row items-center gap-3 rounded-2xl bg-popover py-2.5 pr-3.5 pl-2.5 shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0",
      upright && "lg:w-72 lg:flex-col lg:items-stretch lg:p-3.5",
    )}
  >
    {way && (
      <Drawing
        way={way}
        slow={slow}
        yes={yes}
        className={cn("h-16 w-24 shrink-0 thumbs:max-sm:portrait:hidden", upright && "lg:h-34 lg:w-full")}
      />
    )}
    <div className="min-w-0">
      <div aria-live="polite">
        <h2 className="flex items-center gap-1.5 text-base leading-5 font-semibold tracking-tight">
          {yes ? (
            <>
              <Sf name="checkmark" className="size-4.5 text-[#30a852]" />
              That's it
            </>
          ) : (
            title
          )}
        </h2>
        <p
          className={cn(
            "mt-0.5 text-sm leading-5 text-pretty text-foreground/80 transition-opacity duration-200",
            yes && "opacity-45",
          )}
        >
          <Words says={says} />
        </p>
      </div>
      <div className="mt-1 flex items-center justify-between gap-4">
        {step ? (
          <span role="img" aria-label={`Step ${step[0] + 1} of ${step[1]}`} className="flex gap-1.5">
            {Array.from({ length: step[1] }, (_, n) => (
              <i
                key={n}
                className={cn(
                  "size-1.5 rounded-full",
                  n < step[0] || (yes && n === step[0])
                    ? "bg-foreground/70"
                    : n === step[0]
                      ? "bg-ring"
                      : "bg-foreground/20",
                )}
              />
            ))}
          </span>
        ) : (
          <span />
        )}
        <Act
          action="close"
          variant="ghost"
          size="sm"
          onClick={skip}
          className={cn(
            "relative -mr-2 h-7 px-2 text-sm text-muted-foreground after:absolute after:-inset-2",
            yes && "invisible",
          )}
        >
          Skip
        </Act>
      </div>
    </div>
  </Card>
);
/** One thing at a time, at the foot of the picture: what a key does here, or how to do what he has not managed yet. */
export const Guide = ({ lesson }: { lesson: Lesson }) => {
  const device = useView("device"),
    sizing = useView("sizing"),
    glass = device === "touch",
    board = !!useView("game")?.hearts,
    hint = useView("hint"),
    told = useView("told"),
    { symbol, says, action, other, accept } = useView("notice"),
    wheel = useView("wheel") !== null,
    busy = [
      useView("finding"),
      useView("telling"),
      useView("map") === "large",
      useView("sheet") !== "none",
      sizing,
    ].some(Boolean),
    card = hint && !hint.small && !busy;
  const near = useView("map") === "near",
    /** On glass a lesson comes where the messages come, and under them. What he can tap stays by his thumbs. */ aside =
      glass && !!(card || (hint?.small && !busy && !told));
  return (
    <div
      className={cn(
        "pointer-events-none! absolute left-1/2 flex w-max max-w-[calc(100%-1.75rem)] -translate-x-1/2 flex-col-reverse items-center gap-2 top-19.5",
        glass && !aside && "low:top-auto low:bottom-3.5 low:flex-col",
        aside &&
          "top-[calc(anchor(--news_bottom,3.375rem)+.5rem)] right-3.5 left-auto translate-x-0 items-end low:max-w-84",
        glass && !aside && "slim:top-auto slim:bottom-60",
        board && glass && !aside && "md:top-auto md:bottom-24",
        !glass && "low:top-3.5 low:left-3.5 low:translate-x-0 low:items-start",
        !glass &&
          !card && [
            "lg:top-auto lg:bottom-(--foot) lg:flex-col max-[100rem]:lg:bottom-19",
            near ? "lg:max-w-[calc(100%-44rem)]" : "lg:max-w-[calc(100%-29.5rem)]",
          ],
        !glass && card && "lg:top-auto lg:bottom-32 lg:left-6 lg:translate-x-0 lg:flex-col lg:items-start lg:max-w-76",
      )}
    >
      {accept && told && !busy && (
        <div role="status" className={cn(pill, "pointer-events-auto flex-wrap justify-center")}>
          <span>{say(says)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              hush();
              accept();
            }}
          >
            Use Automatic
          </Button>
          <Button variant="ghost" size="sm" onClick={hush}>
            Keep my setting
          </Button>
        </div>
      )}
      {!accept && (
        <p
          role="status"
          onClick={
            glass && told && action
              ? () => {
                  input.finger(action, true);
                  input.finger(action, false);
                }
              : undefined
          }
          className={cn(
            pill,
            "touch:min-h-12 touch:px-5 touch:text-base",
            glass && told && action && "pointer-events-auto",
            (!told || wheel || (glass && action) || (card && action) || (sizing && !action)) && "hidden",
          )}
        >
          {symbol && <Sf name={symbol} className="size-5" />}
          {action && <Slot action={action} />}
          {says}
          {other && (
            <>
              <span className="w-1" />
              <Slot action={other.action} />
              {other.says}
            </>
          )}
        </p>
      )}
      {hint?.small && !busy && (
        <p role="status" className={cn(pill, "starting:opacity-0")}>
          {hint.title && <b className="font-semibold">{hint.title}</b>}
          <span className="flex flex-wrap items-center justify-center gap-x-1.5">
            <Words says={hint.says} />
          </span>
        </p>
      )}
      <Sizing />
      {card && <Shows hint={hint} upright={!glass} skip={() => lesson.skip()} />}
    </div>
  );
};
