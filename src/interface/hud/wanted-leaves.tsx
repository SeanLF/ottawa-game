import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { past } from "../../base/core/old-city-check.ts";
import { money } from "../../play/money/rules.ts";
import { Sf } from "./glyphs.tsx";
import { useView } from "./view.ts";

export const LEAF =
  "M32 1.5L37.6 12.2L43.6 9.2L40.9 26.4L48.6 18.8L50.6 23.2L59.4 21.4L56.4 30.6L60.8 33.2L45.6 45.2L47.6 50.8L33.3 48.6L33.1 62.5L30.9 62.5L30.7 48.6L16.4 50.8L18.4 45.2L3.2 33.2L7.6 30.6L4.6 21.4L13.4 23.2L15.4 18.8L23.1 26.4L20.4 9.2L26.4 12.2Z";
const TONES = ["#e6d5ab", "#dcae46", "#f1591d", "#e8222b", "#7a1f2b"],
  GREEN = "var(--lost)",
  WIDE = 32,
  STEP = 15,
  READS = 4000;
const Leaf = ({ tone, right, className }: { tone: string; right: number; className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    aria-hidden
    className={cn("absolute top-0 overflow-visible stroke-black/25 stroke-1 drop-shadow-[0_1px_1px_#0003]", className)}
    style={{ width: WIDE, height: WIDE, right, fill: tone }}
  >
    <path d={LEAF} />
  </svg>
);
const Eye = ({ hidden, fades }: { hidden: boolean; fades: number }) => (
  <span
    role="img"
    aria-label={hidden ? "Hidden" : "They see you"}
    className={cn(
      "grid size-7 shrink-0 place-items-center rounded-full p-0.75",
      !hidden && "bg-destructive text-white",
    )}
    style={hidden ? { background: `conic-gradient(${GREEN} ${fades * 360}deg, var(--muted) 0)` } : undefined}
  >
    <span className={cn("grid size-full place-items-center rounded-full", hidden && "bg-card")}>
      <Sf name={hidden ? "eye.slash.fill" : "eye.fill"} className="size-3.5" />
    </span>
  </span>
);
let count = 0;
export const Leaves = ({ className }: { className: string }) => {
  const game = useView("game"),
    leaves = game?.leaves,
    bill = game?.bill,
    sum = bill?.sum ?? 0,
    says = leaves?.why || bill?.last || "",
    line = [says, sum > 0 ? `Bill ${money(sum, past())}` : ""].filter(Boolean).join("|"),
    [read, reads] = useState(""),
    now = leaves?.now ?? 0,
    was = useRef(0),
    [fallen, drop] = useState<{ id: number; n: number; wait: number }[]>([]);
  useEffect(() => {
    const before = was.current;
    was.current = now;
    if (now < before)
      drop((all) => [
        ...all,
        ...Array.from({ length: before - now }, (_, k) => ({
          id: (count += 1),
          n: now + k,
          wait: (before - now - 1 - k) * 110,
        })),
      ]);
  }, [now]);
  useEffect(() => {
    const late = setTimeout(() => reads(line), READS);
    return () => clearTimeout(late);
  }, [line]);
  if (!now && !fallen.length && (!line || read === line)) return null;
  return (
    <div
      role="region"
      aria-label="Wanted"
      className={cn(
        "pointer-events-none! flex w-max max-w-72 items-center gap-2.5 rounded-3xl bg-card px-3 py-1.5 shadow-lift",
        className,
      )}
    >
      {line && read !== line && (
        <div role="status" className="min-w-0 pl-1 text-sm leading-4.5">
          {says && <p className="font-semibold text-balance">{says}</p>}
          {sum > 0 && <p className="text-muted-foreground tabular-nums">{`Bill ${money(sum, past())}`}</p>}
        </div>
      )}
      {now > 0 && leaves && <Eye {...leaves} />}
      {(now > 0 || fallen.length > 0) && (
        <span
          role="img"
          aria-label={`${now} of ${leaves?.of ?? TONES.length} maple leaves`}
          className="relative shrink-0"
          style={{ height: WIDE, width: WIDE + Math.max(0, now - 1) * STEP }}
        >
          {Array.from({ length: now }, (_, n) => (
            <Leaf
              key={n}
              right={(now - 1 - n) * STEP}
              tone={
                n === now - 1 && leaves
                  ? `color-mix(in oklab, ${GREEN} ${Math.round(leaves.fades * 100)}%, ${TONES[n]})`
                  : TONES[n]
              }
              className="transition-[right,scale,opacity] duration-350 ease-out starting:scale-180 starting:opacity-0 motion-reduce:transition-none"
            />
          ))}
          {fallen.map(({ id, n, wait }) => (
            <span
              key={id}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) drop((all) => all.filter((l) => l.id !== id));
              }}
              className="absolute inset-0 animate-leaf-falls motion-reduce:opacity-0"
              style={{ animationDelay: `${wait}ms` }}
            >
              <Leaf right={0} tone={TONES[n]} className="animate-leaf-sways [animation-delay:inherit]" />
            </span>
          ))}
        </span>
      )}
    </div>
  );
};
