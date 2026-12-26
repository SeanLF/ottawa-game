import { cn } from "cn";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import hands from "../controls/touch.json" with { type: "json" };
import { Sf } from "./glyphs";
import { light, PadPicture } from "./pad";
import { padOf, type Point, rim, RISE } from "./pads.ts";
import { sceneOf } from "./parts";
import { useFrame, useView } from "./view";
import words from "./welcome.json" with { type: "json" };

/** The screen with what lies on the glass, drawn where the fingers find it. */
const Glass = () => (
  <svg viewBox={`0 0 ${hands.wide} ${hands.high}`} className="block w-full" aria-hidden>
    <clipPath id="glass"><rect width={hands.wide} height={hands.high} rx="44" /></clipPath>
    <image href={sceneOf("today")} width={hands.wide} height={hands.high} preserveAspectRatio="xMidYMid slice" clipPath="url(#glass)" />
    <rect x="4" y="4" width={hands.wide - 8} height={hands.high - 8} rx="40" fill="#0005" strokeWidth="8" className="stroke-foreground/60" />
    {hands.hands.map(({ symbol, says, how, at: [x, y, r] }) => {
      const map = how === "Pinch on the map", stick = how === "Left thumb", free = ["Drag", "Pinch"].includes(how) || says === "Go there";
      return (
        <g key={says}>
          {map ? <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx="18" className="fill-[#e9e5da] stroke-white" strokeWidth="4" /> : <circle cx={x} cy={y} r={r} strokeWidth="5" className={cn(stick ? "fill-black/35 stroke-white/80" : free ? "fill-white/25 stroke-white" : "fill-[#2a2a2c] stroke-white/40")} strokeDasharray={free ? "14 10" : undefined} />}
          {stick ? <circle cx={x} cy={y} r={r * 0.45} fill="#fff" /> : <foreignObject x={x - r * 0.62} y={y - r * 0.62} width={r * 1.24} height={r * 1.24}><Sf name={symbol} className={cn("size-full!", map ? "text-[#1c1c1e]" : "text-white")} /></foreignObject>}
        </g>
      );
    })}
  </svg>
);
interface Line { keys: string; d: string; end: Point }
/** A picture in the middle, what each part of it does on both sides, and a line from the words to the part. */
export const Stage = ({ of, children }: { of: "pad" | "touch"; children: ReactNode }) => {
  const family = useView("family"), pad = padOf(family), stage = useRef<HTMLDivElement>(null), picture = useRef<HTMLDivElement>(null), [size, setSize] = useState([1, 1]), [lines, setLines] = useState<Line[]>([]);
  /** A browser tells of a controller only once a button on it was pressed. */
  const alone = useView("device") !== "pad" && of === "pad" && !navigator.getGamepads().some(Boolean);
  const [x0, y0, wide] = of === "pad" ? [-16, -RISE - 14, pad.wide + 32] : [0, 0, hands.wide];
  useLayoutEffect(() => {
    const at = stage.current, drawn = picture.current;
    if (!at || !drawn) return;
    const draw = () => {
      const all = at.getBoundingClientRect(), p = drawn.getBoundingClientRect(), k = p.width / wide, on = ([x, y]: Point): Point => [p.left - all.left + (x - x0) * k, p.top - all.top + (y - y0) * k];
      setSize([all.width, all.height]);
      setLines([...at.querySelectorAll<HTMLElement>("[data-points]")].map((card) => {
        const { points = "[]", via = "[]", keys = "", side } = card.dataset, r = card.getBoundingClientRect(), way = JSON.parse(via) as Point[], [x, y]: Point = side === "top" ? [r.left + r.width / 2, r.bottom + 2] : [side === "left" ? r.right + 8 : r.left - 8, r.top + r.height / 2];
        /** Back in the units of the picture, to find the side of the button that looks this way. */
        const from: Point = [(x - p.left) / k + x0, (y - p.top) / k + y0], end = on(rim(JSON.parse(points) as number[], way.at(-1) ?? from));
        return { keys, end, d: `M${[[x - all.left, y - all.top], ...way.map(on), end].map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}` };
      }));
    };
    const sized = new ResizeObserver(draw);
    sized.observe(at);
    sized.observe(drawn);
    return () => sized.disconnect();
  }, [of, family, wide, x0, y0]);
  useFrame(() => { if (of === "pad") light(stage.current); });
  return (
    <div className="@container">
      {alone && <p role="status" className="mb-4 text-center text-[0.9375rem] text-foreground/80">{words.pad}</p>}
      <div ref={stage} className="relative mx-auto grid max-w-[80rem] grid-cols-2 items-start gap-x-5 gap-y-5 @min-[52rem]:grid-cols-[minmax(0,1fr)_44%_minmax(0,1fr)] @min-[52rem]:items-center @min-[52rem]:gap-x-12 @min-[52rem]:gap-y-3">
        {children}
        <div ref={picture} className="col-span-2 row-start-1 mx-auto w-full max-w-96 @min-[52rem]:col-span-1 @min-[52rem]:col-start-2 @min-[52rem]:row-start-2 @min-[52rem]:max-w-none">{of === "pad" ? <PadPicture className="w-full [--lit:var(--ring)]" /> : <Glass />}</div>
        <svg viewBox={`0 0 ${size[0]} ${size[1]}`} className="pointer-events-none absolute inset-0 hidden size-full overflow-visible @min-[52rem]:block" aria-hidden>
          {lines.map(({ keys, d, end: [x, y] }) => (
            <g key={d} data-key={keys} className="group/line">
              <path d={d} strokeWidth="4" strokeLinejoin="round" className="fill-none stroke-black/35" />
              <path d={d} strokeWidth="1.5" strokeLinejoin="round" className="fill-none stroke-foreground/75 group-data-lit/line:stroke-white group-data-lit/line:[stroke-width:3]" />
              <circle cx={x} cy={y} r="3.5" strokeWidth="1.5" className="fill-white stroke-black/50" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};
const place = { top: "col-span-2 justify-self-center @min-[52rem]:col-span-1 @min-[52rem]:col-start-2 @min-[52rem]:row-start-1", left: "@min-[52rem]:col-start-1 @min-[52rem]:row-start-2 @min-[52rem]:justify-items-end @min-[52rem]:text-right", right: "@min-[52rem]:col-start-3 @min-[52rem]:row-start-2" };
export const Side = ({ side, children }: { side: keyof typeof place; children: ReactNode }) => <div data-side={side} className={cn("grid content-center justify-items-start gap-2.5 @min-[52rem]:gap-7 self-start @min-[52rem]:self-center", place[side])}>{children}</div>;
export const Label = ({ side, points, via, keys, children }: { side: keyof typeof place; points: number[]; via: number[][]; keys: string[]; children: ReactNode }) => <ul data-side={side} data-points={JSON.stringify(points)} data-via={JSON.stringify(via)} data-keys={keys.join(" ")}>{children}</ul>;
