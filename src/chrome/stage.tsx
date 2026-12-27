import { cn } from "cn";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { light, PadPicture } from "./pad";
import { padOf, type Point, rim, RISE } from "./pads.ts";
import { useFrame, useView } from "./view";
import words from "./welcome.json" with { type: "json" };

interface Line {
  keys: string;
  d: string;
  end: Point;
}
/** A picture in the middle, what each part of it does on both sides, and a line from the words to the part. */
export const Stage = ({ children }: { children: ReactNode }) => {
  const family = useView("family"),
    pad = padOf(family),
    stage = useRef<HTMLDivElement>(null),
    picture = useRef<HTMLDivElement>(null),
    [size, setSize] = useState([1, 1]),
    [lines, setLines] = useState<Line[]>([]);
  /** A browser tells of a controller only once a button on it was pressed. */
  const alone = useView("device") !== "pad" && !navigator.getGamepads().some(Boolean);
  const x0 = -16,
    y0 = -RISE - 14,
    wide = pad.wide + 32;
  useLayoutEffect(() => {
    const at = stage.current,
      drawn = picture.current;
    if (!at || !drawn) return;
    const draw = () => {
      const all = at.getBoundingClientRect(),
        p = drawn.getBoundingClientRect(),
        k = p.width / wide,
        on = ([x, y]: Point): Point => [p.left - all.left + (x - x0) * k, p.top - all.top + (y - y0) * k];
      setSize([all.width, all.height]);
      setLines(
        [...at.querySelectorAll<HTMLElement>("[data-points]")].map((card) => {
          const { points = "[]", via = "[]", keys = "", side } = card.dataset,
            r = card.getBoundingClientRect(),
            way = JSON.parse(via) as Point[],
            [x, y]: Point =
              side === "top"
                ? [r.left + r.width / 2, r.bottom + 2]
                : [side === "left" ? r.right + 8 : r.left - 8, r.top + r.height / 2];
          /** Back in the units of the picture, to find the side of the button that looks this way. */
          const from: Point = [(x - p.left) / k + x0, (y - p.top) / k + y0],
            end = on(rim(JSON.parse(points) as number[], way.at(-1) ?? from));
          return {
            keys,
            end,
            d: `M${[[x - all.left, y - all.top], ...way.map(on), end].map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}`,
          };
        }),
      );
    };
    const sized = new ResizeObserver(draw);
    sized.observe(at);
    sized.observe(drawn);
    return () => sized.disconnect();
  }, [family, wide, y0]);
  useFrame(() => {
    light(stage.current);
  });
  return (
    <div className="@container">
      {alone && (
        <p role="status" className="mb-4 text-center text-[0.9375rem] text-foreground/80">
          {words.pad}
        </p>
      )}
      <div
        ref={stage}
        className="relative mx-auto grid max-w-[80rem] grid-cols-2 items-start gap-x-5 gap-y-5 @min-[52rem]:grid-cols-[minmax(0,1fr)_44%_minmax(0,1fr)] @min-[52rem]:items-center @min-[52rem]:gap-x-12 @min-[52rem]:gap-y-3"
      >
        {children}
        <div
          ref={picture}
          className="col-span-2 row-start-1 mx-auto w-full max-w-96 @min-[52rem]:col-span-1 @min-[52rem]:col-start-2 @min-[52rem]:row-start-2 @min-[52rem]:max-w-none"
        >
          <PadPicture className="w-full [--lit:var(--ring)]" />
        </div>
        <svg
          viewBox={`0 0 ${size[0]} ${size[1]}`}
          className="pointer-events-none absolute inset-0 hidden size-full overflow-visible @min-[52rem]:block"
          aria-hidden
        >
          {lines.map(({ keys, d, end: [x, y] }) => (
            <g key={d} data-key={keys} className="group/line">
              <path d={d} strokeWidth="4" strokeLinejoin="round" className="fill-none stroke-black/35" />
              <path
                d={d}
                strokeWidth="1.5"
                strokeLinejoin="round"
                className="fill-none stroke-foreground/75 group-data-lit/line:stroke-white group-data-lit/line:[stroke-width:3]"
              />
              <circle cx={x} cy={y} r="3.5" strokeWidth="1.5" className="fill-white stroke-black/50" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};
const place = {
  top: "col-span-2 justify-self-center @min-[52rem]:col-span-1 @min-[52rem]:col-start-2 @min-[52rem]:row-start-1",
  left: "@min-[52rem]:col-start-1 @min-[52rem]:row-start-2 @min-[52rem]:justify-items-end @min-[52rem]:text-right",
  right: "@min-[52rem]:col-start-3 @min-[52rem]:row-start-2",
};
export const Side = ({ side, children }: { side: keyof typeof place; children: ReactNode }) => (
  <div
    data-side={side}
    className={cn(
      "grid content-center justify-items-start gap-2.5 @min-[52rem]:gap-7 self-start @min-[52rem]:self-center",
      place[side],
    )}
  >
    {children}
  </div>
);
export const Label = ({
  side,
  points,
  via,
  keys,
  children,
}: {
  side: keyof typeof place;
  points: number[];
  via: number[][];
  keys: string[];
  children: ReactNode;
}) => (
  <ul data-side={side} data-points={JSON.stringify(points)} data-via={JSON.stringify(via)} data-keys={keys.join(" ")}>
    {children}
  </ul>
);
