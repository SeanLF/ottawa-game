import { cn } from "cn";
import { useId, useRef } from "react";
import { input, type PadKey } from "../core/controls";
import { type Family, isPadKey } from "../controls/family.ts";
import type { Way } from "./guide.ts";
import { padOf, type Part, partOf, RISE } from "./pads.ts";
import { useFrame, useView } from "./view";

const STICKS = ["Gamepad_Left2D", "Gamepad_Right2D"] as const;
const CAP = 0.92,
  REACH = 0.5,
  drawn = ["Gamepad_LeftTriggerAxis", "Gamepad_RightTriggerAxis"] as const;
/** What he holds down lights up, here and in the words beside the picture. */
export const light = (root: ParentNode | null): void => {
  for (const e of root?.querySelectorAll<HTMLElement | SVGElement>("[data-key]") ?? [])
    e.toggleAttribute(
      "data-lit",
      (e.dataset.key ?? "").split(" ").some((k) => isPadKey(k) && input.down.has(k)),
    );
};
/** The PlayStation one is white everywhere, so that it is the same thing in a lesson and in the menu. A line of shadow keeps its edge on a white card. */
const Shot = ({ family }: { family: Family }) => {
  const { wide, high } = padOf(family),
    size = { width: wide, height: high };
  return (
    <image
      href={`/pad/${family === "playstation" ? "playstation-white" : family}.webp`}
      {...size}
      className={cn(family === "playstation" && "drop-shadow-[0_0_3px_#0009] dark:drop-shadow-none")}
    />
  );
};
const origin = ({ x, y }: Part) => ({ transformOrigin: `${x}px ${y}px` });
const arrows: Partial<Record<Way["moves"], readonly number[]>> = {
  side: [90, 270],
  up: [0],
  down: [180],
  steer: [0, 90, 270],
};

/** His own controller. What he presses lights up on it at once; what he shall press glows, and moves as his thumb should. */
export const PadPicture = ({
  teach = null,
  className,
}: {
  teach?: { k: PadKey; moves: Way["moves"] } | null;
  className?: string;
}) => {
  const family = useView("family"),
    id = CSS.escape(useId()),
    root = useRef<SVGSVGElement>(null),
    { wide, high } = padOf(family),
    asked = teach && partOf(family, teach.k);
  useFrame(() => {
    light(root.current);
    const axes = input.holder()?.axes;
    STICKS.forEach((k, n) => {
      const cap = root.current?.querySelector<SVGGElement>(`[data-cap="${k}"]`),
        part = partOf(family, k),
        [x, y] = [axes?.[n * 2] ?? 0, axes?.[n * 2 + 1] ?? 0],
        own = input.down.has(k);
      if (!cap || !part) return;
      cap.style.transform = own
        ? `translate(${(x * part.r * REACH).toFixed(1)}px, ${(y * part.r * REACH).toFixed(1)}px)`
        : "";
      cap.parentElement?.toggleAttribute("data-own", own);
    });
  });
  const button = (k: string, part: Part | null) =>
    part && (
      <polygon
        key={k}
        data-key={k}
        data-moves={teach?.k === k ? teach.moves : undefined}
        points={part.points.join(" ")}
        strokeWidth="7"
        strokeLinejoin="round"
        style={origin(part)}
        className={cn(
          "transition-[scale] duration-100 data-lit:scale-92 data-lit:fill-(--lit) data-lit:stroke-white data-lit:opacity-100!",
          part.behind ? "fill-[#3b3f45] stroke-[#5a5f67]" : "fill-transparent stroke-transparent",
          teach?.k === k && (part.behind ? "fill-(--lit) stroke-white" : "fill-(--lit)/45 stroke-white"),
        )}
      />
    );
  return (
    <svg
      ref={root}
      viewBox={`-16 ${-RISE - 14} ${wide + 32} ${high + RISE + 28}`}
      className={cn("block", className)}
      aria-hidden
    >
      {asked && (
        <radialGradient id={`${id}glow`}>
          <stop offset=".33" stopColor="var(--lit)" stopOpacity=".1" />
          <stop offset=".38" stopColor="var(--lit)" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--lit)" stopOpacity="0" />
        </radialGradient>
      )}
      {drawn.map((k) => button(k, partOf(family, k)))}
      <Shot family={family} />
      {asked && (
        <circle
          cx={asked.x}
          cy={asked.y}
          r={asked.r * (teach.k.endsWith("2D") ? 1.9 : 2.7)}
          fill={`url(#${id}glow)`}
          data-glow
        />
      )}
      {STICKS.map((k) => {
        const part = partOf(family, k),
          here = teach?.k === k || (teach?.k.endsWith("Thumbstick") && partOf(family, teach.k)?.x === part?.x);
        return (
          part && (
            <g key={k}>
              <clipPath id={id + k}>
                <circle cx={part.x} cy={part.y} r={part.r * CAP} />
              </clipPath>
              <circle cx={part.x} cy={part.y} r={part.r * 0.98} fill="#08090a" />
              <g
                data-moves={here ? teach?.moves : undefined}
                style={{ ...origin(part), "--far": `${part.r * REACH}px` } as never}
              >
                <g data-cap={k}>
                  <g clipPath={`url(#${id + k})`}>
                    <Shot family={family} />
                  </g>
                  <circle
                    data-key={`${k} ${k.replace("2D", "Thumbstick")}`}
                    cx={part.x}
                    cy={part.y}
                    r={part.r * CAP}
                    strokeWidth="10"
                    className={cn(
                      "fill-transparent stroke-transparent data-lit:fill-(--lit) data-lit:stroke-white",
                      here && "fill-(--lit)/70 stroke-white",
                    )}
                  />
                </g>
              </g>
              {here && teach && (
                <g
                  className="fill-none stroke-white"
                  strokeWidth="30"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ filter: "drop-shadow(0 2px 5px #000a)" }}
                >
                  {arrows[teach.moves]?.map((a) => (
                    <path
                      key={a}
                      transform={`rotate(${a} ${part.x} ${part.y})`}
                      d={`M${part.x - 38} ${part.y - part.r * 1.6}l38 -38l38 38`}
                    />
                  ))}
                </g>
              )}
            </g>
          )
        );
      })}
      {padOf(family)
        .leads.flatMap((l) => l.keys)
        .filter((k) => !k.endsWith("2D") && !k.endsWith("Thumbstick") && !k.endsWith("TriggerAxis"))
        .map((k) => button(k, partOf(family, k)))}
    </svg>
  );
};
