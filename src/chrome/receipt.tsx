import { cityOf, yearOf, type City } from "../cities/city";
import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";
import type { Receipt as Rows } from "../games/board.ts";
import { world } from "../core/world";
import { LEAF } from "./leaves";
import papers from "./papers.json";

interface Sheet {
  rows: Rows["rows"] /** What the insurance had to say, in place of the pleasantries at the foot. */;
  aside?: string;
  mailed: boolean;
  at: { day: number; month: number; hour: number; year: number };
  number: number;
}
const TWO = (n: number): string => String(n).padStart(2, "0"),
  MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  SHORT = ["JA", "FE", "MR", "AP", "MY", "JU", "JY", "AU", "SE", "OC", "NO", "DE"];
const time = (hour: number): string => `${TWO(Math.floor(hour))}:${TWO(Math.floor((hour % 1) * 60))}`;
const ordinal = (n: number): string =>
  `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
/** The same deeds give the same number, so the one on the paper does not jump when he says sorry. */
const numbered = (rows: Rows["rows"]): number =>
  [...(rows[0]?.says ?? "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 90_000, 7) + 10_000;
/** Paper torn off on a serrated edge, at the top and at the bottom. */
const TEETH =
  "conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top / 0.5rem 51% repeat-x, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom / 0.5rem 51% repeat-x";
const Leaf = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" aria-hidden className={cn("fill-current", className)}>
    <path d={LEAF} />
  </svg>
);
/** Ink that did not take everywhere, as from a rubber stamp in a hurry. */
const Worn = () => (
  <svg aria-hidden className="absolute size-0">
    <filter id="worn">
      <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="4" result="n" />
      <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.6" result="m" />
      <feComposite in="SourceGraphic" in2="m" operator="in" />
    </filter>
  </svg>
);
const Stamp = ({ mailed, className, style }: { mailed: boolean; className?: string; style?: CSSProperties }) => (
  <span
    className={cn(
      "absolute grid justify-items-center rounded-md border-3 border-current px-3 py-1 leading-none font-black tracking-wider uppercase transition-[scale,opacity] delay-900 duration-200 ease-out starting:scale-160 starting:opacity-0 motion-reduce:transition-none",
      className,
    )}
    style={{ filter: "url(#worn)", ...style }}
  >
    <span className="text-[1.375em]">{mailed ? "Unpaid" : "Paid"}</span>
    <span className="mt-1 border-t-2 border-current pt-1 text-[0.875em]">{mailed ? "Impayé" : "Payé"}</span>
  </span>
);
const Lines = ({
  rows,
  children,
  french,
  total,
  each,
}: {
  rows: Rows["rows"];
  french: string;
  total: string;
  each: string;
  children?: ReactNode;
}) => (
  <dl className="grid">
    {rows.map(({ says, dit, value }, k) => {
      const last = k === rows.length - 1;
      return (
        <div key={says} className={cn("flex items-baseline justify-between gap-4", each, last && total)}>
          <dt>
            {last ? "Total" : says}
            {!last && dit && dit !== says && (
              <span lang="fr" className={cn("block", french)}>
                {dit}
              </span>
            )}
          </dt>
          <dd className="shrink-0 tabular-nums">{value}</dd>
          {last && children}
        </div>
      );
    })}
  </dl>
);

const Till = ({ rows, aside, mailed, at, number }: Sheet) => {
  const p = papers.today,
    rule = "my-2.5 border-t border-dashed border-current opacity-50";
  return (
    <div
      className="w-80 bg-[linear-gradient(178deg,#0000_31%,#0000000d_32%,#fff0_34%,#0000_66%,#0000000f_67%,#fff0_69%),linear-gradient(90deg,#e9e7e1,#fbfaf7_9%,#fdfcfa_88%,#e6e4de)] px-6 pt-7 pb-8 font-mono text-[0.8125rem] leading-[1.3] text-[#2b2a33]"
      style={{ mask: TEETH }}
    >
      <div className="grid justify-items-center text-center">
        <Leaf className="size-9" />
        <b className="mt-1.5 text-[1.1875rem] leading-tight tracking-tight">{p.from[0]}</b>
        <b className="text-[1.1875rem] leading-tight tracking-tight">{p.from[1]}</b>
        <span className="mt-1 text-[0.6875rem]">{p.at}</span>
      </div>
      <div className={rule} />
      <div className="flex justify-between text-[0.6875rem]">
        <span>
          {at.year}-{TWO(at.month)}-{TWO(at.day)} {time(at.hour)}
        </span>
        <span>
          {p.number} {number}
        </span>
      </div>
      <div className="flex justify-between text-[0.6875rem]">
        <span>{(mailed ? p.mailed : p.kind).join(" / ")}</span>
      </div>
      <div className={rule} />
      <Lines
        rows={rows}
        each="py-1"
        french="text-[0.6875rem] opacity-65"
        total="relative mt-2 border-y-3 border-double border-current py-2 text-[1.5rem] leading-none font-bold"
      />
      <p className="mt-4 pr-28 text-[0.6875rem] leading-4 text-balance">
        {aside ? (
          <b className="block text-[0.8125rem] leading-[1.35]">{aside}</b>
        ) : (
          p.foot.map((f) => (
            <span key={f} className="block">
              {f}
            </span>
          ))
        )}
      </p>
      <div
        aria-hidden
        className="mx-auto mt-5 h-9 w-56 opacity-85"
        style={{
          background: `repeating-linear-gradient(90deg, currentColor 0 1px, #0000 1px 3px, currentColor 3px 5px, #0000 5px 6px, currentColor 6px 7px, #0000 7px ${10 + (number % 4)}px)`,
        }}
      />
      <Stamp
        mailed={mailed}
        className={cn(
          "right-5 bottom-21 -rotate-14 font-sans text-base mix-blend-multiply",
          mailed ? "text-[#c8202b]" : "text-[#2b4fa8]",
        )}
      />
    </div>
  );
};
/** Three cents took a letter anywhere in the country then. The post office struck its ring over the stamp. */
const Postage = ({ at }: Pick<Sheet, "at">) => (
  <svg viewBox="0 0 150 84" aria-hidden className="absolute top-4 right-4 w-36 -rotate-2 overflow-visible">
    <g transform="translate(86 4)">
      <rect
        width="50"
        height="62"
        fill="#f3ead2"
        stroke="#f3ead2"
        strokeWidth="5"
        strokeDasharray="0 6.2"
        strokeLinecap="round"
      />
      <rect x="3" y="3" width="44" height="56" fill="#b5442a" />
      <rect x="5.5" y="5.5" width="39" height="51" fill="none" stroke="#f3ead2" strokeWidth="0.8" />
      <g transform="translate(12 13) scale(0.41)" fill="#f3ead2">
        <path d={LEAF} />
      </g>
      <text x="25" y="12.500" textAnchor="middle" fontSize="5" fill="#f3ead2" fontFamily="Copperplate, serif">
        CANADA
      </text>
      <text x="25" y="51" textAnchor="middle" fontSize="6.200" fill="#f3ead2" fontFamily="Copperplate, serif">
        3 CENTS
      </text>
    </g>
    <g fill="none" stroke="#2a2620" strokeWidth="1.500" opacity="0.72" transform="rotate(-9 60 38)">
      <circle cx="58" cy="36" r="25" />
      <circle cx="58" cy="36" r="15.500" strokeWidth="0.800" />
      <path d="M84 26h52M84 32h52M84 38h52M84 44h52" />
      <g fill="#2a2620" stroke="none" fontFamily="Copperplate, serif" textAnchor="middle">
        <text x="58" y="20" fontSize="7.500">
          OTTAWA
        </text>
        <text x="58" y="35" fontSize="7">
          {SHORT[at.month - 1]} {at.day}
        </text>
        <text x="58" y="43" fontSize="7">
          {String(at.year).slice(2)}
        </text>
        <text x="58" y="58.500" fontSize="6">
          ONT.
        </text>
      </g>
    </g>
  </svg>
);
/** What the clerk filled in, on a typewriter: script was too hard to read. */
const TYPED = "[font-family:American_Typewriter,Courier_New,monospace] font-semibold text-[#1c2750]";
const Billhead = ({ rows, mailed, at, number }: Sheet) => {
  const p = papers.old;
  return (
    <div className="w-104 max-w-[calc(100vw-2.5rem)] bg-[radial-gradient(ellipse_at_50%_42%,#f5ebd0_38%,#e9d9b2_78%,#cfb884)] p-3 [font-family:Baskerville,Georgia,serif] text-[#2a2118]">
      <div className="border-3 border-double border-[#2a2118cc] px-5 pt-4 pb-4">
        <div className={cn("grid", mailed ? "justify-items-start pr-28" : "justify-items-center text-center")}>
          <span className="[font-family:Copperplate,serif] text-[0.8125rem] tracking-widest uppercase">
            {p.from[0]}
          </span>
          <span className="[font-family:Bodoni_72,Didot,serif] text-[2.125rem] leading-none font-bold tracking-tight">
            {p.from[1]}
          </span>
          <span className="mt-1.5 text-[0.875rem] italic">{p.at}</span>
        </div>
        {mailed && <Postage at={at} />}
        <div className="mt-3 flex items-center gap-2 text-[#2a2118]">
          <i className="h-px flex-1 bg-current" />
          <Leaf className="size-3.5" />
          <i className="h-px flex-1 bg-current" />
        </div>
        <p className="mt-2 flex items-baseline justify-between text-[0.9375rem]">
          <span>
            {p.number} <span className={cn(TYPED, "text-[0.9375rem]")}>{number % 1000}</span>
          </span>
          <span>
            Ottawa,{" "}
            <span className={cn(TYPED, "text-[0.9375rem]")}>
              {ordinal(at.day)} {MONTHS[at.month - 1]}
            </span>{" "}
            {at.year}
          </span>
        </p>
        <p className="mt-0.5 mb-1.5 text-[0.9375rem]">
          To <span className={cn(TYPED, "text-[0.9375rem]")}>the Undersigned Person</span>, Debtor
        </p>
        <Lines
          rows={rows}
          each={cn(TYPED, "border-b border-[#2a211840] py-1.5 text-[1.0625rem] leading-6")}
          french="[font-family:Baskerville,serif] text-[0.875rem] leading-5 font-normal text-[#2a2118d9] italic"
          total="relative border-b-3 border-double border-[#2a2118] py-2 text-[1.5rem]"
        />
        <p className="mt-3 text-center text-[0.8125rem] leading-5 italic">
          {p.foot.map((f) => (
            <span key={f} className="block">
              {f}
            </span>
          ))}
        </p>
      </div>
      <Stamp
        mailed={mailed}
        className="bottom-14 left-1/2 -translate-x-1/2 -rotate-11 rounded-full px-6 py-2 [font-family:Rockwell,serif] text-base text-[#a02c22] mix-blend-multiply"
      />
    </div>
  );
};
const Note = ({ rows, aside, mailed, at }: Sheet) => {
  const p = papers.solarpunk;
  return (
    <div className="relative w-88 rounded-[3px_9px_4px_11px] bg-[radial-gradient(circle_at_18%_30%,#8a9a5b55_0_1.5px,#0000_2px),radial-gradient(circle_at_72%_64%,#b0703c55_0_1.5px,#0000_2px),radial-gradient(circle_at_44%_82%,#6f7f4355_0_2px,#0000_2.500px),radial-gradient(circle_at_60%_18%,#c9963e66_0_1px,#0000_1.500px),linear-gradient(#f7f1df,#f0e8d0)] [background-size:83px_71px,97px_89px,113px_103px,61px_67px,auto] px-6 pt-6 pb-6 [font-family:Bradley_Hand,Noteworthy,cursive] text-[1.0625rem] leading-6 text-[#31452f]">
      <span aria-hidden className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 -rotate-3 bg-[#d98f4e99]" />
      <b className="block text-[1.4375rem] leading-7">{p.from[1]}</b>
      <span lang="fr" className="block text-[0.9375rem] opacity-70">
        {p.from[0]}
      </span>
      <p className="mt-1 text-[0.9375rem] opacity-70">
        {MONTHS[at.month - 1]} {at.day}. {(mailed ? p.mailed : p.kind)[1]}.
      </p>
      <div className="mt-3">
        <Lines
          rows={rows}
          each="border-b-2 border-dotted border-[#31452f40] py-1.5"
          french="text-[0.875rem] leading-5 opacity-65"
          total="border-0 pt-2.5 text-[1.5rem] font-bold"
        />
      </div>
      <p className="mt-3 pr-14 text-[0.9375rem] leading-5">{aside ?? p.foot[0]}</p>
      {!aside && (
        <p lang="fr" className="mt-1 pr-14 text-[0.8125rem] leading-4 opacity-65">
          {p.foot[1]}
        </p>
      )}
      <svg
        viewBox="0 0 40 52"
        aria-hidden
        className="absolute right-5 bottom-5 w-10 fill-none stroke-[#5c7f3a] stroke-2 [stroke-linecap:round]"
      >
        <path d="M20 50C20 38 20 30 20 20" />
        <path d="M20 30C8 30 5 20 6 13C15 13 20 19 20 30Z" fill="#8fb05c" />
        <path d="M20 22C20 10 27 5 36 5C36 15 31 22 20 22Z" fill="#a9c573" />
      </svg>
    </div>
  );
};
const Invoice = ({ rows, aside, mailed, number }: Sheet) => {
  const p = papers.cyberpunk;
  return (
    <div
      className="relative w-84 border border-[#2ff3e0] bg-[#070b14f2] px-5 pt-4 pb-5 font-mono text-[0.8125rem] leading-5 text-[#c9fff8] shadow-[0_0_24px_#2ff3e066,inset_0_0_28px_#2ff3e01f]"
      style={{ clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 1.25rem), calc(100% - 1.25rem) 100%, 0 100%)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <b className="block text-[1.1875rem] leading-6 text-white">{p.from[1]}</b>
          <span lang="fr" className="block text-[0.75rem] opacity-65">
            {p.from[0]}
          </span>
        </div>
        <span className="mt-1 bg-[#ff2e88] px-1.5 text-[0.6875rem] font-bold text-white">
          {p.number}
          {number}
        </span>
      </div>
      <p className="mt-1 text-[0.6875rem] opacity-65">
        {p.at}. {(mailed ? p.mailed : p.kind)[1]}.
      </p>
      <div className="mt-3 border-t border-[#2ff3e066] pt-1.5">
        <Lines
          rows={rows}
          each="py-1"
          french="text-[0.6875rem] leading-4 opacity-55"
          total="mt-1.5 border-t border-[#2ff3e066] pt-2.5 text-[1.625rem] leading-none font-bold text-[#ff5aa2] [text-shadow:0_0_14px_#ff2e88]"
        />
      </div>
      <p className="mt-3 text-[0.6875rem] leading-4 opacity-70">
        {aside ?? p.foot[0]}
        {!aside && (
          <span lang="fr" className="block opacity-75">
            {p.foot[1]}
          </span>
        )}
      </p>
      <p className="mt-2.5 flex items-center gap-2 text-[0.75rem] font-bold text-[#ffd84d]">
        <i className="size-2 animate-pulse bg-current" />
        {mailed ? "Past due · En retard" : "Taken from your account · Prélevé"}
      </p>
    </div>
  );
};
const SHEETS: Record<City["paper"], (s: Sheet) => ReactNode> = {
  till: Till,
  billhead: Billhead,
  note: Note,
  invoice: Invoice,
};
/** What he did, on paper, in both official languages: handed over with the arrest, or sent by mail when he got away. Each city writes its bills its own way. */
export const Receipt = ({
  rows,
  mailed = false,
  className,
}: {
  rows: Rows["rows"];
  mailed?: boolean;
  className?: string;
}) => {
  const { style, month, hour } = world.get(),
    now = new Date(),
    { paper } = cityOf(style),
    Paper = SHEETS[paper];
  return (
    <div
      className={cn(
        "text-left drop-shadow-[0_10px_22px_#0007] [clip-path:inset(-2rem_-2rem_-3rem_-2rem)] transition-[clip-path,translate] duration-900 starting:[clip-path:inset(-2rem_-2rem_100%_-2rem)] motion-reduce:transition-none",
        paper === "till" ? "ease-[steps(18)]" : "ease-out",
        className,
      )}
    >
      <Worn />
      <div className="relative">
        <Paper
          rows={rows.filter((r) => !r.aside)}
          aside={rows.find((r) => r.aside)?.says}
          mailed={mailed}
          at={{ day: now.getDate(), month, hour, year: yearOf(style, now) }}
          number={numbered(rows)}
        />
      </div>
    </div>
  );
};
