import { cn } from "cn";
import { Keys, Sf } from "./glyphs";
import { bind, useView } from "./view";

/** What the fight in the air shows. Where the marks stand moves with every frame, so it does not go through here (see air/marks.ts). */
export interface Duelling {
  lock: "none" | "takes" | "on";
  missiles: readonly [now: number, of: number];
  flares: readonly [now: number, of: number] /** Which wave of how many, when there is more than one. */;
  wave: readonly [now: number, of: number] | null /** One is after him. */;
  warned: boolean /** Nobody may shoot here. */;
  quiet: boolean;
}
const Row = ({
  says,
  action,
  symbol,
  now,
  of,
  calls = false,
}: {
  says: string;
  action: string;
  symbol: string;
  now: number;
  of: number;
  calls?: boolean;
}) => (
  <div
    role="img"
    aria-label={`${says}: ${now} of ${of}`}
    className={cn(
      "flex items-center gap-1.5 rounded-full px-2 py-1 transition-colors duration-150",
      calls && "bg-[#ff453a]/75",
    )}
  >
    <Keys action={action} className="h-5 min-w-5 bg-black/45 text-xs text-white" />
    <span className="flex gap-0.5">
      {Array.from({ length: of }, (_, k) => (
        <Sf
          key={k}
          name={symbol}
          className={cn("size-3.5 transition-opacity duration-150", k >= now && "opacity-25")}
        />
      ))}
    </span>
  </div>
);
const CORNERS = "M-50 -30V-50H-30M30 -50H50V-30M50 30V50H30M-30 50H-50V30",
  MARK = "absolute top-0 left-0 opacity-0 will-change-[translate] drop-shadow-[0_0_1.5px_#000c]";
export const Duel = () => {
  const now = useView("duel"),
    busy = [useView("finding"), useView("telling"), useView("map") === "large", useView("sheet") !== "none"].some(
      Boolean,
    );
  if (!now) return null;
  return (
    <div
      role="region"
      aria-label="Fight in the air"
      className={cn("pointer-events-none! fixed inset-0 text-white", busy && "invisible")}
    >
      <svg
        ref={bind("duel sight")}
        viewBox="-50 -50 100 100"
        className={cn(MARK, "-mt-5 -ml-5 size-10 fill-none stroke-current", now.quiet && "text-white/40")}
      >
        <circle r="26" strokeWidth="4" />
        <path d="M0 0h.01" strokeWidth="9" strokeLinecap="round" />
      </svg>
      <svg
        ref={bind("duel lock")}
        viewBox="-52 -52 104 104"
        className={cn(
          MARK,
          "-mt-8 -ml-8 size-16 fill-none stroke-current",
          now.lock === "on" ? "text-[#ff9f0a]" : "text-white",
        )}
      >
        <path d={CORNERS} strokeWidth={now.lock === "on" ? 7 : 4} />
      </svg>
      <div ref={bind("duel arrow")} className={cn(MARK, "-mt-8 -ml-8 grid size-16 place-items-center text-[#ff453a]")}>
        <Sf ref={bind("duel way")} name="location.north.fill" className="size-7" />
        <b
          ref={bind("duel far")}
          className="info absolute top-full left-1/2 -translate-x-1/2 text-sm whitespace-nowrap text-white tabular-nums"
        />
      </div>
      <div className="info absolute bottom-[calc(14%+1.25rem)] left-1/2 flex -translate-x-1/2 items-center gap-3 text-sm font-semibold whitespace-nowrap max-sm:bottom-[calc(var(--foot)+3.5rem)]">
        <Row says="Missiles" action="missile" symbol="location.north.fill" now={now.missiles[0]} of={now.missiles[1]} />
        <Row
          says="Flares"
          action="flares"
          symbol="sparkles"
          now={now.flares[0]}
          of={now.flares[1]}
          calls={now.warned}
        />
        {now.quiet && <span>Nobody shoots here</span>}
        {now.wave && <span className="tabular-nums">{`Wave ${now.wave[0]} of ${now.wave[1]}`}</span>}
      </div>
    </div>
  );
};
