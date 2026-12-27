import { cn } from "cn";
import { type CSSProperties, type ReactNode, useId } from "react";
import { input } from "../core/controls";
import { isPadKey, keyOn } from "../controls/family.ts";
import { keyName } from "../controls/resolve.ts";
import { cap } from "./glyphs";
import type { Way } from "./guide.ts";
import { PadPicture } from "./pad";
import { useView } from "./view";

type Moves = Way["moves"];
/** How far a drawn part goes, in the units of its drawing, and which arrows stand beside it. */
const far = (px: number): CSSProperties => ({ "--far": `${px}px` }) as CSSProperties;
const arrows: Record<Moves, readonly number[]> = {
  side: [90, 270],
  up: [0],
  down: [180],
  steer: [0, 90, 270],
  press: [],
  hold: [],
  tap: [],
  click: [],
};
const Arrows = ({
  moves,
  x,
  y,
  off,
  size,
  className = "stroke-(--lit)",
}: {
  moves: Moves;
  x: number;
  y: number;
  off: number;
  size: number;
  className?: string;
}) => (
  <g className={cn("fill-none", className)} strokeWidth={size * 0.32} strokeLinecap="round" strokeLinejoin="round">
    {arrows[moves].map((a) => (
      <path
        key={a}
        transform={`rotate(${a} ${x} ${y})`}
        d={`M${x - size} ${y - off}L${x} ${y - off - size}L${x + size} ${y - off}`}
      />
    ))}
  </g>
);

const Pad = ({ way: { action, moves } }: { way: Way }) => {
  const family = useView("family"),
    own = useView("keys").find((c) => c.action === action)?.gamepad,
    k = keyOn(family, own?.map(keyName));
  return <PadPicture teach={k && isPadKey(k) ? { k, moves } : null} className="size-full" />;
};

const BOARD: readonly (readonly (readonly [code: string, wide: number])[])[] = [
    [["Tab", 1.5], ...[..."QWERTYUIOP"].map((c) => [`Key${c}`, 1] as const)],
    [["CapsLock", 1.8], ...[..."ASDFGHJKL"].map((c) => [`Key${c}`, 1] as const), ["", 0.7]],
    [["ShiftLeft", 2.3], ...[..."ZXCVBNM"].map((c) => [`Key${c}`, 1] as const), ["ShiftRight", 2.2]],
    [
      ["", 1.3],
      ["", 1.3],
      ["Space", 6.2],
      ["", 1.3],
      ["", 1.4],
    ],
  ],
  KEY = 20,
  GAP = 3,
  SEEN = 144;
const SIDE: Record<string, string> = { "+y": "up", "-x": "left", "+x": "right", "-y": "down" };
const Keyboard = ({ way: { action, moves } }: { way: Way }) => {
  const own = useView("keys").find((c) => c.action === action),
    stick = own?.is === "stick",
    lit = new Map(
      (own?.keyboard ?? []).slice(0, stick ? 4 : 1).map((k) => [keyName(k), stick ? SIDE[k.slice(-2)] : "up"]),
    );
  const shown = (code: string): string | undefined => {
    const side = lit.get(code);
    return side &&
      (!stick || side === (moves === "down" ? "down" : "up") || (moves === "steer" && side !== "down")) &&
      (moves !== "down" || side === "down")
      ? side
      : undefined;
  };
  if (![...lit.keys()].some((k) => BOARD.some((row) => row.some(([code]) => code === k))))
    return (
      <svg viewBox="0 0 80 60" className="size-full" aria-hidden>
        <Key x={18} y={10} wide={44} high={40} says={cap([...lit.keys()][0] ?? "")} moves={moves} />
      </svg>
    );
  /** Only the part of the keyboard around the keys, so that they can be read. */
  const at = BOARD.flatMap((row) => {
      let x = 0;
      return row.flatMap(([code, wide]) => {
        const from = x;
        x += wide * (KEY + GAP);
        return shown(code) ? [(from + x) / 2] : [];
      });
    }),
    middle = (Math.min(...at) + Math.max(...at)) / 2;
  return (
    <svg
      viewBox={`${Math.max(-6, Math.min(262 - SEEN, middle - SEEN / 2))} -8 ${SEEN} ${SEEN * 0.72}`}
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
      aria-hidden
    >
      {BOARD.map((row, n) => {
        let x = 0;
        return row.map(([code, wide], k) => {
          const at = x,
            side = shown(code);
          x += wide * (KEY + GAP);
          return (
            <Key
              key={k}
              x={at}
              y={n * (KEY + GAP)}
              wide={wide * (KEY + GAP) - GAP}
              high={KEY}
              says={side ? cap(code) : ""}
              moves={side && (side === "left" || side === "right" ? side : moves === "press" ? "press" : "hold")}
            />
          );
        });
      })}
    </svg>
  );
};
const Key = ({
  x,
  y,
  wide,
  high,
  says,
  moves,
}: {
  x: number;
  y: number;
  wide: number;
  high: number;
  says: string;
  moves?: string;
}) => (
  <g data-moves={moves} style={{ transformOrigin: `${x + wide / 2}px ${y + high / 2}px` }}>
    <rect
      x={x}
      y={y}
      width={wide}
      height={high}
      rx={high * 0.22}
      className={moves ? "fill-(--lit)" : "fill-foreground/12"}
    />
    {says && (
      <text
        x={x + wide / 2}
        y={y + high / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={high * 0.66}
        className="fill-white font-semibold"
      >
        {says}
      </text>
    )}
  </g>
);

/** Seen from above, with a cable, a light from the left and a wheel, so that it is a thing on a desk and not a pill. */
const Mouse = ({ way: { moves } }: { way: Way }) => {
  const id = CSS.escape(useId()),
    body = "M110 16C132 16 141 31 142.500 54C144 78 141 114 110 114C79 114 76 78 77.500 54C79 31 88 16 110 16Z";
  return (
    <svg viewBox="0 0 220 130" className="size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}top`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#d3d6da" />
        </linearGradient>
        <clipPath id={`${id}left`}>
          <path d="M60 0H109V58C96 58 84 56 60 52Z" />
        </clipPath>
      </defs>
      <g data-moves={moves === "click" ? undefined : moves} style={far(26)}>
        <path
          d="M110 18C110 4 118 4 118 -12"
          className="fill-none stroke-foreground/45"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d={body}
          fill={`url(#${id}top)`}
          stroke="#0003"
          strokeWidth="1.500"
          style={{ filter: "drop-shadow(0 5px 6px #0004)" }}
        />
        <path
          d={body}
          clipPath={`url(#${id}left)`}
          data-moves={moves === "click" ? "press" : undefined}
          className={moves === "click" || moves === "side" ? "fill-(--lit)" : "fill-transparent"}
          style={{ transformOrigin: "95px 40px" }}
        />
        <path d="M110 17V58M78 53C96 59 124 59 142 53" strokeWidth="1.500" className="fill-none stroke-black/25" />
        <rect x="105.500" y="29" width="9" height="19" rx="4.500" fill="#4a4e55" />
        <path d="M107 35H113M107 38.500H113M107 42H113" stroke="#fff5" strokeWidth="1" />
      </g>
      <Arrows moves={moves} x={110} y={65} off={moves === "side" ? 78 : 54} size={11} />
    </svg>
  );
};
const Finger = ({ way: { moves } }: { way: Way }) => (
  <svg viewBox="0 0 220 130" className="size-full" aria-hidden>
    <rect
      x="22"
      y="12"
      width="176"
      height="106"
      rx="16"
      className="fill-foreground/8 stroke-foreground/45"
      strokeWidth="2.5"
    />
    <path d="M22 78H198" strokeWidth="2" className="stroke-foreground/20" />
    <Arrows moves={moves} x={110} y={65} off={moves === "side" ? 62 : 34} size={9} />
    <g data-moves={moves} style={{ ...far(24), transformOrigin: "110px 65px" }}>
      <circle cx="110" cy="65" r="17" strokeWidth="4" className="fill-(--lit)/85 stroke-white" />
    </g>
  </svg>
);
/** His own device with the one part lit, moving as the hand moves. */
export const Drawing = ({
  way,
  slow,
  yes,
  className,
}: {
  way: Way;
  slow: boolean;
  yes: boolean;
  className?: string;
}): ReactNode => {
  const device = useView("device"),
    Own = device === "pad" ? Pad : device === "touch" ? Finger : way.action ? Keyboard : input.mice() ? Mouse : Finger;
  return (
    <div
      data-drawing
      data-slow={slow || undefined}
      data-yes={yes || undefined}
      className={cn("[--lit:#1a7bf2] data-yes:[--lit:#30a852]", className)}
    >
      <Own key={device + way.moves + (way.action ?? "")} way={way} />
    </div>
  );
};
