import { cn } from "cn";
import {
  type ComponentProps,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { factsOf } from "../chrome/facts.ts";
import { Keys, Sf } from "../chrome/glyphs";
import { Badge } from "../chrome/ui/badge";
import { Kbd } from "../chrome/ui/kbd";
import { useView } from "../chrome/view";
import { say } from "../shell/words.ts";
import { shelf } from "../taking/shelf.ts";
import { aboutOf, barred, lit, nameOf, numberOf, open, pushed, seenAs, slotsOf, wants as wanted, wheel } from ".";
import { partOf } from "./quarters.ts";
import { pages, type Slot } from "./slots.ts";
import { begins, moves, RESTS, type Touch } from "./thumb.ts";

/** Each thing lies on a disc of its own around the middle. He points roughly its way: the whole direction counts, not the disc alone. */
const ACROSS = 474,
  RIM = ACROSS / 2 - 6,
  MOST = 120,
  AIR = 10,
  HUB = 108,
  REST = 250,
  rem = (px: number): string => `${px / 16}rem`;
/** How large the discs are when so many share the ring, and how far from the middle they lie. */
const discs = (of: number): { size: number; far: number } => {
  const s = of < 3 ? 1 : Math.sin(Math.PI / of),
    size = Math.min(MOST, (2 * RIM * s - AIR) / (1 + s));
  return { size, far: RIM - size / 2 };
};
const scenes = import.meta.glob<string>("./scenes/*.webp", { query: "?url", import: "default", eager: true }),
  sceneAt = (s: Slot): string | undefined => (s.set?.style ? scenes[`./scenes/${s.id}.webp`] : undefined);
const RING = { inner: HUB + 8, outer: RIM, air: 8, soft: 12 },
  VIEW = `${-ACROSS / 2} ${-ACROSS / 2} ${ACROSS} ${ACROSS}`;
/** The cities, a picture of each on its part of the ring. The one he points at has the blue edge and lies on top. */
const Scenes = ({ slots, at }: { slots: readonly Slot[]; at: number | null }) => {
  const all = slots.map((one, n) => ({ one, n, ...partOf(n, slots.length, RING) }));
  return (
    <>
      <svg viewBox={VIEW} className="absolute inset-0 size-full overflow-visible drop-shadow-md" aria-hidden>
        {all
          .toSorted((a, b) => Number(a.n === at) - Number(b.n === at))
          .map(({ one, n, d, box }) => (
            <g
              key={one.id}
              className={cn(
                "transition-[scale] duration-160 ease-sheet motion-reduce:transition-none",
                n === at && "scale-104",
              )}
            >
              <mask id={`part-${one.id}`} maskUnits="userSpaceOnUse" {...box}>
                <path d={d} fill="#fff" stroke="#fff" strokeWidth={RING.soft * 2} strokeLinejoin="round" />
              </mask>
              <path
                d={d}
                strokeWidth={RING.soft * 2 + (n === at ? 8 : 0)}
                strokeLinejoin="round"
                className={n === at ? "fill-ring stroke-ring" : "fill-black stroke-black"}
              />
              <image
                href={sceneAt(one)}
                {...box}
                preserveAspectRatio="xMidYMid slice"
                mask={`url(#part-${one.id})`}
                className={cn(
                  "transition-opacity duration-160 motion-reduce:transition-none",
                  at !== null && n !== at && "opacity-60",
                )}
              />
            </g>
          ))}
      </svg>
      {all.map(({ one, name }) => (
        <Badge
          key={one.id}
          variant="raised"
          size="lg"
          role="menuitem"
          aria-label={nameOf(one)}
          aria-current={lit(one) || undefined}
          className="absolute -translate-1/2"
          style={{ left: rem(ACROSS / 2 + name.x), top: rem(ACROSS / 2 + name.y) }}
        >
          {lit(one) && <Tick data-icon="inline-start" />}
          {nameOf(one)}
        </Badge>
      ))}
    </>
  );
};
/** In use. */
const Tick = (props: ComponentProps<"i">) => (
  <i {...props} className="grid size-4 place-items-center rounded-full bg-[#34c759] text-white">
    <Sf name="checkmark" className="size-2.5" />
  </i>
);
/** What is left in a gun, where rounds are counted. */
const Left = ({ s, long = false, className }: { s: Slot; long?: boolean; className?: string }) => {
  const [left, magazine] = useView("game")?.ammo?.[s.hand ?? ""] ?? [];
  if (left === undefined || magazine === undefined) return null;
  const out = left === 0,
    low = left <= magazine;
  return (
    <Badge size="sm" variant={out ? "out" : low ? "low" : long ? "default" : "raised"} className={className}>
      {out ? say("Out") : low ? say(`${left} left`) : long ? say(`${left} rounds`) : left}
    </Badge>
  );
};
let turned = 0;
/** The two buttons that turn the page stand at the ends of the row they turn. */
const TURNS = "h-7! w-auto! min-w-7! text-sm!";
const Turn = ({ action, on }: { action: string; on: boolean }) => (
  <span
    className={cn("grid size-9.5 shrink-0 place-items-center rounded-full bg-card shadow-lift", !on && "invisible")}
  >
    <Keys action={action} className={cn(TURNS, "border-0! bg-transparent! shadow-none!")} />
  </span>
);
const Hub = ({ s, says, hint }: { s: Slot | null; says: string; hint: boolean }) => {
  if (!s)
    return (
      <>
        <b className="text-xl font-bold tracking-tight">{says}</b>
        {hint && (
          <span className="mt-1.5 w-38 text-sm leading-4.5 text-balance text-muted-foreground">
            Hold one to see what it is
          </span>
        )}
      </>
    );
  const wants = barred(s),
    facts = factsOf(s).slice(0, 3);
  return (
    <>
      <b className="text-lg leading-5.5 font-bold tracking-tight text-balance">{nameOf(s)}</b>
      <Left s={s} long className="mt-1.5" />
      {wants ? (
        <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Sf name={s.hand ? "lock.fill" : "snowflake"} className="size-4" />
          {wanted(s)}
        </span>
      ) : facts.length ? (
        <dl className="mt-2 grid w-34 grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-1.5 text-left text-xs text-muted-foreground">
          {facts.map((f) => (
            <div key={f.says} className="contents">
              <dt>{f.says}</dt>
              <dd className="h-1 overflow-hidden rounded-full bg-foreground/18">
                <i
                  className="block h-full rounded-full bg-foreground transition-[width] duration-200 ease-sheet"
                  style={{ width: `${Math.round(f.share * 100)}%` }}
                />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <span className="mt-1.5 w-38 text-xs leading-4 text-balance text-muted-foreground">{aboutOf(s)}</span>
      )}
      {shelf.all(s.id).length > 1 && (
        <span className="mt-2 flex items-center gap-1.5 text-xs font-medium">
          <Keys action="nextmake" className={TURNS} />
          {say(`${shelf.all(s.id).length} of these`)}
        </span>
      )}
      {lit(s) && (
        <span className="mt-2 flex items-center gap-1 text-xs font-medium">
          <Tick />
          In use
        </span>
      )}
    </>
  );
};
/** How much of its full size the wheel has room for: all of it on a desk, less on a phone. */
const useFit = (open: boolean): [RefObject<HTMLDivElement | null>, number] => {
  const room = useRef<HTMLDivElement>(null),
    [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const e = room.current;
    if (!open || !e) return;
    const measure = (): void => {
        const full = (ACROSS / 16) * Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        setFit(Math.min(1, e.clientWidth / full, e.clientHeight / full));
      },
      seen = new ResizeObserver(measure);
    seen.observe(e);
    measure();
    return () => seen.disconnect();
  }, [open]);
  return [room, fit];
};
/** A finger on the wheel. After it looked or turned a page, letting go takes nothing. */
const useFinger = (on: boolean, round: RefObject<HTMLDivElement | null>) => {
  const touch = useRef<Touch | null>(null),
    rests = useRef(0),
    at = useRef([0, 0]);
  const place = ([x, y]: number[]): [number, number] => {
    const r = round.current?.getBoundingClientRect();
    return r ? [((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2] : [0, 0];
  };
  const goes = (now: number): void => {
    if (!touch.current) return;
    const [next, by] = moves(touch.current, at.current[0], at.current[1], now);
    touch.current = next;
    if (by) wheel.turn(by);
    if (next.does === "looks") wheel.looks(...place(at.current));
  };
  const ends = (): void => clearTimeout(rests.current);
  useEffect(() => ends, []);
  return {
    place,
    hears: on
      ? {
          onPointerDown: (e: PointerEvent) => {
            ends();
            if (!e.isPrimary) return;
            at.current = [e.clientX, e.clientY];
            touch.current = begins(e.clientX, e.clientY, performance.now());
            rests.current = window.setTimeout(() => goes(performance.now()), RESTS + 5);
          },
          onPointerMove: (e: PointerEvent) => {
            if (!e.isPrimary) return;
            at.current = [e.clientX, e.clientY];
            goes(performance.now());
          },
          onPointerUp: ends,
          onPointerCancel: ends,
          onContextMenu: (e: MouseEvent) => e.preventDefault(),
          onClickCapture: (e: MouseEvent) => {
            if (touch.current && touch.current.does !== "tap") e.stopPropagation();
          },
        }
      : {
          onPointerMove: (e: PointerEvent) => {
            if (e.pointerType === "mouse") pushed(e.movementX, e.movementY);
          },
        },
  };
};
/** Held open by one button: what he has, what he rides and what he plays. */
export const Wheel = () => {
  const now = useView("wheel"),
    quick = useView("quick"),
    pad = useView("device") === "pad",
    finger = useView("device") === "touch",
    round = useRef<HTMLDivElement>(null),
    [room, fit] = useFit(now !== null);
  useView("hand");
  const { place, hears } = useFinger(finger, round);
  if (!now) return null;
  const { says } = pages[now.page],
    slots = slotsOf(now.page),
    s = now.at === null ? null : slots[now.at],
    { size, far } = discs(slots.length);
  return (
    <div
      role="menu"
      aria-label="Quick wheel"
      className="fixed inset-0 z-30 flex touch-none select-none [-webkit-touch-callout:none] cursor-none flex-col items-center justify-center gap-3 bg-black/30 text-foreground pt-[max(.75rem,env(safe-area-inset-top))] pr-[max(.75rem,var(--side-r))] pb-[max(.75rem,env(safe-area-inset-bottom))] pl-[max(.75rem,var(--side-l))] low:flex-row backdrop-blur-md transition-opacity duration-120 starting:opacity-0"
      {...hears}
      onClick={(e) => {
        if (!finger) {
          wheel.take();
          return;
        }
        const [x, y] = place([e.clientX, e.clientY]),
          off = (Math.hypot(x, y) * ACROSS) / 2;
        if (off < HUB - 12 && s) wheel.take();
        else if (off < HUB - 12 || off > ACROSS / 2 + 12) wheel.shut();
        else wheel.tapped(x, y);
      }}
      onWheel={(e) => {
        if (e.timeStamp - turned > REST && Math.abs(e.deltaY) > 2) {
          turned = e.timeStamp;
          wheel.turn(Math.sign(e.deltaY));
        }
      }}
    >
      <div className={cn("flex max-w-full shrink-0 items-center gap-2 low:flex-col", !finger && "low:w-36")}>
        {!finger && <Turn action={pad ? "wheel" : "lastpage"} on={!(pad && now.by === "wheel")} />}
        <div className="max-w-full rounded-full thumbs:max-sm:rounded-3xl low:rounded-[1.375rem] bg-card p-1 shadow-lift">
          <ol className="flex gap-1 text-sm font-semibold thumbs:max-sm:grid thumbs:max-sm:grid-cols-3 thumbs:max-sm:text-center low:flex-col low:gap-0.5 thumbs:low:gap-1">
            {pages.map(
              (p, n) =>
                open(n) && (
                  <li
                    key={p.says}
                    aria-current={n === now.page || undefined}
                    onClick={
                      finger
                        ? (e) => {
                            e.stopPropagation();
                            wheel.to(n);
                          }
                        : undefined
                    }
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-muted-foreground touch:py-2.5 low:py-1 low:text-center thumbs:low:py-2",
                      n === now.page && "bg-foreground text-background",
                    )}
                  >
                    {p.says}
                  </li>
                ),
            )}
          </ol>
        </div>
        {!finger && <Turn action="nextpage" on={pad ? now.by !== "moves" : now.by !== "arms"} />}
      </div>
      <div
        ref={room}
        className="grid max-h-[29.75rem] min-h-0 w-full low:self-stretch min-w-0 flex-1 place-items-center"
      >
        <div style={{ width: rem(ACROSS * fit), height: rem(ACROSS * fit) }}>
          <div className="origin-top-left" style={{ width: rem(ACROSS), transform: `scale(${fit})` }}>
            <div
              key={now.page}
              ref={round}
              className="relative shrink-0"
              style={{ width: rem(ACROSS), height: rem(ACROSS) }}
            >
              <div
                className="absolute inset-0 m-auto rounded-full bg-card shadow-lift"
                style={{ width: rem(HUB * 2), height: rem(HUB * 2) }}
              />
              {slots.every(sceneAt) ? (
                <Scenes slots={slots} at={now.at} />
              ) : (
                slots.map((one, n) => {
                  const way = (n / slots.length) * 2 * Math.PI,
                    number = numberOf(quick, one),
                    at = n === now.at,
                    picture = seenAs(one),
                    wants = barred(one) !== null,
                    x = far * Math.sin(way),
                    y = -far * Math.cos(way);
                  return (
                    <span
                      key={one.id}
                      role="menuitem"
                      aria-label={nameOf(one)}
                      aria-current={lit(one) || undefined}
                      className={cn("springs absolute -translate-1/2 will-change-transform", at && "z-1")}
                      style={
                        {
                          left: rem(ACROSS / 2 + x),
                          top: rem(ACROSS / 2 + y),
                          width: rem(size),
                          height: rem(size),
                          "--x": rem(x),
                          "--y": rem(y),
                          "--late": `${n * 8}ms`,
                        } as CSSProperties
                      }
                    >
                      <span
                        className={cn(
                          "relative block size-full transition-[scale] duration-160 ease-sheet motion-reduce:transition-none",
                          at && "scale-116",
                        )}
                      >
                        {/** The ring is a body and no outline: Safari left pieces of the outline behind. */}
                        <i aria-hidden className={cn("absolute -inset-1 rounded-full bg-ring", !at && "invisible")} />
                        <span className="relative grid size-full grid-cols-1 grid-rows-1 place-items-center rounded-full bg-card shadow-lift">
                          {picture ? (
                            <img
                              src={picture}
                              alt=""
                              draggable={false}
                              className={cn("size-[82%] object-contain", wants && "[filter:grayscale(1)_opacity(.38)]")}
                            />
                          ) : (
                            <Sf name={one.symbol} className={cn("size-[36%]", wants && "opacity-40")} />
                          )}
                        </span>
                      </span>
                      {lit(one) && (
                        <i className="absolute top-0 left-0 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white shadow-[0_0_0_2px_var(--card)]">
                          <Sf name="checkmark" className="size-3" />
                        </i>
                      )}
                      <Left s={one} className="absolute bottom-0 left-1/2 z-1 -translate-x-1/2" />
                      {number > 0 && !pad && !finger && (
                        <small className="absolute right-0 bottom-0 grid size-5 place-items-center rounded-full bg-card text-xs font-semibold text-muted-foreground tabular-nums shadow-lift">
                          {number}
                        </small>
                      )}
                    </span>
                  );
                })
              )}
              <div className="absolute inset-0 m-auto flex size-50 flex-col items-center justify-center rounded-full px-3 text-center">
                <Hub s={s} says={says} hint={finger && !slots.every(sceneAt)} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {finger && <i aria-hidden className="hidden w-24 shrink-0 thumbs:low:block" />}
      {/** It stays only while the button is down, so it says what letting go does and needs no way out. */}
      {!finger && (
        <ul className="flex shrink-0 gap-5 rounded-full bg-card px-4 py-2 text-sm shadow-lift text-muted-foreground *:flex *:items-center *:gap-2 low:w-36 low:flex-col low:gap-2.5 low:self-end low:rounded-3xl low:py-3 low:leading-4.5 low:text-balance">
          {pad && (
            <li>
              <Keys action="point" />
              Choose
            </li>
          )}
          <li className={cn(s && "text-foreground")}>
            <Keys action={now.by} />
            {s ? "Let go to take it" : "Let go to close"}
          </li>
          {!pad && s && (
            <li>
              <Kbd>1–8</Kbd>Assign shortcut
            </li>
          )}
        </ul>
      )}
    </div>
  );
};
