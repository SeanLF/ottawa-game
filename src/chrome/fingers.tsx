import { cn } from "cn";
import { touch } from "../core/controls";
import { say } from "../shell/words.ts";
import { Sf } from "./glyphs";

const Part = ({
  says,
  rows,
  round = false,
}: {
  says: string;
  rows: typeof touch.moves /** They look as they do on the glass. */;
  round?: boolean;
}) => (
  <section className="min-w-0">
    <h3 className="mb-1.5 px-3.5 text-sm low:mb-1 font-semibold text-muted-foreground">{say(says)}</h3>
    <ul className="divide-y divide-white/8 overflow-hidden rounded-2xl bg-white/8">
      {rows.map((row) => (
        <li key={row.says} className="flex min-h-14 items-center gap-3.5 px-3.5 py-2 low:min-h-11 low:gap-3 low:py-1">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center low:size-8.5",
              round && "rounded-full bg-black/45 text-white ring-1 ring-white/15",
            )}
          >
            <Sf name={row.symbol} className={round ? "size-5 low:size-4.5" : "size-6 text-white/80"} />
          </span>
          <span className="min-w-0">
            <b className="block text-[.9375rem] leading-5 font-semibold low:leading-4.5">{say(row.says)}</b>
            <span className="block text-sm leading-4.5 text-pretty text-white/70 low:text-[.8125rem] low:leading-4">
              {say(row.how)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  </section>
);
/** What the fingers do on the glass, and what each button there is for. */
export const Fingers = () => (
  <div className="mx-auto grid max-w-4xl items-start gap-5 md:grid-cols-2 low:grid-cols-2 low:gap-3.5">
    <Part says="Gestures" rows={touch.moves} />
    <Part says="Buttons" rows={touch.buttons} round />
  </div>
);
