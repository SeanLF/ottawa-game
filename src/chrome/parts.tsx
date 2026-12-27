import { brief } from "../page/stats";
import { say } from "../shell/words.ts";
import { Act } from "./act";
import { defineRegistry, useBoundProp } from "@json-render/react";
import { cn } from "cn";
import {
  Children,
  type CSSProperties,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { type Climate, months } from "../core/calendar";
import { input } from "../core/controls";
import { catalog, type How } from "./catalog";
import { Receipt } from "./receipt";
import type { Board, End } from "../games/board.ts";
import { isPadKey } from "../controls/family.ts";
import { Keys, PadGlyph, Sf, Slot } from "./glyphs";
import { Keyboard } from "./keyboard";
import { Fingers } from "./fingers";
import { Label, Side, Stage } from "./stage";
import { partsOf } from "./guide.ts";
import { ease } from "./ease.ts";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { clock, offered } from "./fields.ts";
import { marks } from "./sight.ts";
import { weatherLine } from "./weather.ts";
import { world as record } from "../core/world";
import { Kbd } from "./ui/kbd";
import { Skeleton } from "./ui/skeleton";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "./ui/select";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";
import { Glide } from "./ui/glide";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Toggle } from "./ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { bind, note, show, useView } from "./view";
import { weatherNow } from "../page/feeds.ts";

const One = ({ kind, name }: How) => {
  if (kind === "key") return <Kbd>{name}</Kbd>;
  if (kind === "button") return isPadKey(name) ? <PadGlyph k={name} className="size-6 in-data-[side]:size-8" /> : null;
  return kind === "symbol" ? (
    <Sf name={name} className="text-muted-foreground in-data-[side]:size-7" />
  ) : (
    <span className="text-muted-foreground">{name}</span>
  );
};
const Row = ({ says, also, how }: { says: string; also: string | null; how: How[] }) => (
  <li
    data-key={how[0]?.kind === "button" ? how[0].name : undefined}
    className="group/row -mx-2 flex min-h-7.5 rounded-lg px-2 in-[section]:mx-0 in-[section]:min-h-10 in-[section]:px-3.5 in-[section]:text-[.9375rem] transition-[background-color,color,scale,box-shadow] duration-150 ease-sheet data-lit:scale-104 data-lit:bg-ring data-lit:shadow-aim items-center justify-between gap-3 leading-tight data-lit:text-white in-data-[side]:min-h-10 in-data-[side]:justify-end in-data-[side]:gap-3 in-data-[side]:text-base in-data-[side]:leading-5 in-data-[side]:flex-row-reverse @min-[52rem]:in-data-[side=left]:flex-row"
  >
    <span>
      {says}
      {also && (
        <small className="block text-xs text-muted-foreground in-data-[side]:text-sm group-data-lit/row:text-white">
          {also.split(". ").map(say).join(". ")}
        </small>
      )}
    </span>
    <span className="flex shrink-0 items-center gap-1">
      {how.map((h) => (
        <One key={h.kind + h.name} {...h} />
      ))}
    </span>
  </li>
);

/** The quiet card at the end of a round: one title, a few numbers, one button. */
const Ending = ({ title, facts, note, extra, done }: End) => (
  <Card
    role="dialog"
    aria-label={say(title)}
    className="absolute top-1/2 left-1/2 w-76 max-w-[calc(100vw-1.75rem)] -translate-1/2 gap-4 p-6 shadow-raise ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-[calc(-50%+6px)] starting:opacity-0"
  >
    <div className="grid gap-0.5 text-center">
      <h2 className="text-[1.375rem] font-semibold tabular-nums">{say(title)}</h2>
      {note && <p className="text-[0.8125rem] text-muted-foreground">{say(note)}</p>}
      {extra && <p className="text-[0.8125rem] text-muted-foreground">{say(extra)}</p>}
    </div>
    <dl className="grid gap-1.5 text-[0.9375rem]">
      {facts.map((f) => (
        <div key={f.says} className="flex justify-between">
          <dt className="text-muted-foreground">{say(f.says)}</dt>
          <dd className="font-semibold tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
    {done ? (
      <Button onClick={done} className="w-full touch:h-11">
        Done
      </Button>
    ) : (
      <Act action="again" size="lg" onClick={() => input.run("again")} className="w-full touch:h-11">
        Again
      </Act>
    )}
  </Card>
);
const Portrait = lazy(() => import("../you/himself").then((m) => ({ default: m.Portrait })));
/** Arrested, or taken out: the word, one sentence, the bill beside it, and at the bottom one panel with what he can answer. */
const Verdict = ({
  title,
  words,
  owes,
  asks,
  court,
  late,
}: { title: string; court: boolean; late: boolean } & Required<Pick<Board, "words" | "owes" | "asks">>) => (
  <section
    key={title}
    role="dialog"
    aria-label={title}
    data-verdict
    className={cn(
      "pointer-events-none! fixed inset-0 grid grid-rows-[auto_1fr] justify-items-center px-6 pb-[7vh] text-center text-white [text-shadow:0_1px_14px_#000a]",
      court
        ? "bg-linear-to-b from-black/75 via-transparent via-40% to-black/50 pt-[5vh]"
        : late
          ? "bg-black pt-[8vh]"
          : "pt-[27vh]",
      late && "grid-rows-[auto_1fr_auto] pb-24",
    )}
  >
    <div className={cn("grid justify-items-center gap-3", owes.length > 0 && "lg:max-[92rem]:pl-[calc(4vw+18rem)]")}>
      <h2 className="text-6xl font-semibold tracking-tight transition-[opacity,scale] delay-300 duration-500 ease-sheet starting:scale-105 starting:opacity-0 max-sm:text-4xl">
        {title}
      </h2>
      {words && (
        <p
          key={words}
          role="status"
          className="max-w-136 text-xl leading-7 text-balance transition-opacity delay-300 duration-300 ease-out starting:opacity-0"
        >
          {words}
        </p>
      )}
      {owes.length > 0 && (
        <p className="text-xl font-semibold tabular-nums lg:hidden">
          Total {owes.filter((r) => !r.aside).at(-1)?.value}
        </p>
      )}
    </div>
    {owes.length > 0 && (
      <Receipt
        rows={owes}
        className="absolute top-1/2 left-[4vw] origin-left -translate-y-1/2 -rotate-2 delay-500 max-lg:hidden [@media(max-height:58rem)]:scale-80"
      />
    )}
    {late && (
      <Suspense>
        <Portrait sight="all" className="my-3 aspect-3/4 h-full bg-transparent! *:[div]:hidden" />
      </Suspense>
    )}
    {asks.length > 0 && (
      <div className="flex gap-1.5 self-end rounded-[1.375rem] bg-[#1c1c1e]/85 p-1.5 shadow-raise backdrop-blur-xl transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-3 starting:opacity-0 max-sm:w-full max-sm:flex-col">
        {asks.map(({ action, says, note: more }) => (
          <Button
            key={action}
            variant="ghost"
            onClick={() => input.run(action)}
            className={cn(
              "pointer-events-auto h-auto justify-start gap-4 rounded-2xl bg-white/8 px-5 py-3.5 text-left text-white! hover:bg-white/18!",
              more
                ? cn("whitespace-normal max-sm:w-full", asks.length > 2 ? "w-76 gap-3 px-4" : "w-92")
                : "min-w-44 justify-center",
            )}
          >
            <Keys action={action} className="h-8! w-auto! min-w-8! bg-white/14! px-2! text-sm! text-white!" />
            <span className="grid gap-0.5">
              <b className="text-[1.0625rem] leading-6 font-semibold">{says}</b>
              {more && <small className="text-[0.9375rem] leading-5 font-normal text-white/70">{more}</small>}
            </span>
          </Button>
        ))}
      </div>
    )}
  </section>
);
const Round = () => {
  const now = useView("game"),
    busy = [useView("finding"), useView("telling"), useView("map") === "large", useView("sheet") !== "none"].some(
      Boolean,
    );
  if (!now) return null;
  const {
    arrows = [],
    sight,
    hits,
    hurts,
    line,
    again,
    dims,
    drained,
    court = false,
    late = false,
    title,
    words = "",
    asks = [],
    owes = [],
    mail,
    end,
    hit,
    intro,
    task,
    keys = [],
  } = now;
  return (
    <>
      {dims !== undefined && (
        <i
          aria-hidden
          data-stays
          className={cn(
            "pointer-events-none! fixed inset-0 bg-black transition-opacity duration-300 ease-out",
            dims ? "opacity-100" : "opacity-0",
          )}
        />
      )}
      {hurts > 0 && (
        <i
          key={`hurt ${hurts}`}
          aria-hidden
          className="pointer-events-none! fixed inset-0 animate-hurt opacity-0 shadow-[inset_0_0_140px_36px_#d0021bdd]"
        />
      )}
      {sight !== "off" && !busy && (
        <span aria-hidden className="pointer-events-none! fixed top-1/2 left-1/2 size-0">
          {sight === "scope" && (
            <svg
              viewBox="-100 -100 200 200"
              className="absolute -top-[42vh] -left-[42vh] size-[84vh] rounded-full stroke-black shadow-[0_0_0_200vmax_#000,inset_0_0_60px_#000]"
            >
              <path d="M-100 0H-6M6 0H100M0 -100V-6M0 6V100" strokeWidth="0.5" />
              <path d="M-100 0H-45M45 0H100M0 45V100" strokeWidth="2" />
            </svg>
          )}
          <svg
            ref={marks}
            viewBox="-100 -100 200 200"
            className={cn(
              "absolute -top-[100px] -left-[100px] size-[200px] fill-none stroke-white [stroke-linecap:round] drop-shadow-[0_0_1.5px_#000c] transition-[opacity,stroke] duration-150 data-[over=true]:stroke-[#ff5a4d]",
              sight === "scope" && "opacity-0",
            )}
            style={{ "--gape": "7px" } as CSSProperties}
          >
            {[0, 90, 180, 270].map((a) => (
              <g
                key={a}
                transform={`rotate(${a})`}
                className={cn("transition-opacity duration-150", sight === "aim" && "opacity-0")}
              >
                <path
                  d="M0 0V-7"
                  className="in-data-[cone=true]:hidden"
                  strokeWidth="2"
                  style={{ translate: "0 calc(-1 * var(--gape))" }}
                />
                <circle
                  r="1"
                  pathLength="360"
                  strokeDasharray="44 316"
                  transform="rotate(-22)"
                  className="not-in-data-[cone=true]:hidden"
                  strokeWidth="2"
                  style={{ r: "var(--gape)" } as CSSProperties}
                />
              </g>
            ))}
            <path d="M0 0h.01" strokeWidth={sight === "aim" ? 2.5 : 3} />
          </svg>
          {hits > 0 && (
            <svg
              key={hits}
              viewBox="0 0 24 24"
              className={cn(
                "absolute top-0 left-0 -translate-1/2 animate-mark stroke-2 opacity-0 drop-shadow-[0_0_1px_#0009]",
                hit === "head" || hit === "down" ? "size-8.5" : "size-6",
                hit === "down" ? "stroke-[#ff453a]" : "stroke-white",
              )}
            >
              <path d="M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5" />
            </svg>
          )}
        </span>
      )}
      {drained && (
        <i
          aria-hidden
          data-stays
          className="pointer-events-none! fixed inset-0 bg-black/55 backdrop-grayscale transition-opacity duration-700 ease-out starting:opacity-0"
        />
      )}
      {mail && !busy && (
        <Receipt
          mailed
          rows={mail}
          className="pointer-events-none! fixed top-20 left-5 origin-top-left -rotate-1 [@media(max-height:58rem)]:scale-85"
        />
      )}
      {title && <Verdict title={title} words={words} owes={owes} asks={asks} court={court} late={late} />}
      {!busy &&
        arrows.map((turn, k) => (
          <span
            key={k}
            aria-hidden
            className="pointer-events-none! fixed size-0"
            style={{
              left: `calc(50% + ${(Math.sin(turn) * 44).toFixed(1)}%)`,
              top: `calc(50% - ${(Math.cos(turn) * 36).toFixed(1)}%)`,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="absolute -top-4 -left-4 size-8 fill-[#d52b1e] stroke-white stroke-[1.5] drop-shadow-[0_1px_3px_#0008]"
              style={{ rotate: `${turn.toFixed(2)}rad` }}
            >
              <path strokeLinejoin="round" d="M12 3L20 19L12 15L4 19Z" />
            </svg>
          </span>
        ))}
      {!busy && task && (
        <Card className="absolute bottom-17 left-5 max-w-[calc(100vw-2.5rem)] flex-row items-center gap-3 px-4 py-2 ring-0">
          <span className="text-sm font-semibold">{say(task.says)}</span>
          <time className="text-sm tabular-nums text-muted-foreground">{task.time}</time>
          {keys.map((k) => (
            <Act
              key={k.action}
              action={k.action}
              variant="secondary"
              size="sm"
              onClick={() => input.run(k.action)}
              className="touch:h-11"
            >
              {say(k.says)}
            </Act>
          ))}
          <Button variant="ghost" size="sm" onClick={task.leave} className="touch:h-11">
            Leave trial
          </Button>
        </Card>
      )}
      {intro && (
        <Card
          role="dialog"
          aria-label={say(intro.title)}
          className="absolute top-1/2 left-1/2 w-max max-w-[calc(100vw-2rem)] -translate-1/2 gap-4 p-6 shadow-raise ring-0"
        >
          <h2 className="text-xl font-semibold">{say(intro.title)}</h2>
          <p className="grid gap-1 text-sm">
            {intro.lines.map((words) => (
              <span key={words}>{say(words)}</span>
            ))}
          </p>
          <div className="flex gap-2">
            <Act action="again" onClick={() => input.run("again")}>
              Start
            </Act>
            <Button variant="ghost" onClick={intro.done}>
              Leave trial
            </Button>
          </div>
        </Card>
      )}
      {end && <Ending {...end} />}
      {line && (
        <Card
          role="status"
          className="absolute bottom-24 left-1/2 w-max max-w-[calc(100vw-1.75rem)] max-[85rem]:bottom-36 max-[85rem]:[@media(min-height:44rem)]:bottom-56 -translate-x-1/2 flex-row items-center gap-3 py-2 pr-2 pl-4 text-[0.9375rem] font-semibold shadow-lift ring-0 transition-[opacity,translate] duration-200 ease-sheet starting:translate-y-1 starting:opacity-0"
        >
          <span className="pr-2">
            {partsOf(say(line)).map((p, n) =>
              p.kind === "text" ? <span key={n}>{p.name}</span> : <Slot key={n} action={p.name} />,
            )}
          </span>
          {again && (
            <Act
              action="again"
              variant="secondary"
              size="sm"
              onClick={() => input.run("again")}
              className="gap-1.5 text-[0.8125rem] touch:h-9"
            >
              Again
            </Act>
          )}
        </Card>
      )}
    </>
  );
};
const Stats = ({ children }: { children: ReactNode }) => {
  const large = useView("stats") === "large",
    busy = [useView("finding"), useView("map") === "large"].some(Boolean);
  return (
    <Card
      aria-label="Statistics"
      role="region"
      data-large={large || undefined}
      className={cn(
        "group/stats pointer-events-none absolute top-3.5 left-3.5 z-10 flex-row items-center gap-3 py-2 pr-3 pl-3.5 text-[0.8125rem] tabular-nums shadow-lift ring-0 max-sm:top-19.5 thumbs:top-3.5 thumbs:left-[13.625rem] low:thumbs:left-[10.375rem] slim:thumbs:top-38 slim:thumbs:left-3.5 thumbs:gap-2 thumbs:py-1 thumbs:pr-2 thumbs:pl-2.5",
        large &&
          "grid w-50 grid-cols-2 items-baseline gap-x-2 gap-y-px p-2.5 text-[0.6875rem] leading-4 thumbs:w-40 thumbs:gap-x-2 thumbs:gap-y-0 thumbs:p-2 thumbs:text-[0.625rem] thumbs:leading-3.5",
        busy && "max-sm:hidden thumbs:hidden",
      )}
    >
      {children}
      {large && (
        <div className="col-span-2 hidden grid-cols-[5rem_1fr] gap-x-2 text-muted-foreground thumbs:grid">
          {brief.map(({ name, says }) => (
            <span key={name} className="whitespace-nowrap">
              <b className="font-medium text-foreground" ref={bind(name)} />
              {says && " "}
              {says}
            </span>
          ))}
        </div>
      )}
      {large && (
        <Button
          variant="ghost"
          aria-label="Close the statistics"
          onClick={() => ease.set({ stats: "off" })}
          className="pointer-events-auto absolute top-1.5 right-1.5 size-6 rounded-full p-0 text-muted-foreground after:absolute after:-inset-2"
        >
          <Sf name="xmark" className="size-3" />
        </Button>
      )}
    </Card>
  );
};
const tint = (m: Climate) =>
  m.snow > 0.3
    ? "#b9d3ee"
    : m.autumn > 0.2
      ? "#e2953f"
      : m.spring > 0.2
        ? "#a9cf73"
        : m.bare > 0.5
          ? "#b9ae9c"
          : "#5fae4e";
const year = `linear-gradient(90deg, ${months.map((m, k) => `${tint(m)} ${(k / (months.length - 1)) * 100}%`).join(", ")})`,
  SIGN = {
    winter: ["snowflake", "text-(--snowflake)"],
    spring: ["camera.macro", "text-(--blossom)"],
    summer: ["sun.max.fill", "text-(--sunny)"],
    autumn: ["leaf.fill", "text-(--leaf)"],
  } as const;
const Weather = () => {
  const now = useSyncExternalStore(record.on, () => record.get().now),
    [line, say] = useState<string | null>(null);
  useEffect(() => {
    if (now)
      weatherNow().then(
        (l) => say(weatherLine(l)),
        () => say(""),
      );
  }, [now]);
  return (
    <div className="flex flex-1 items-center justify-end text-right text-xs text-muted-foreground">
      {now && (line ?? <Skeleton className="h-3 w-24 motion-reduce:animate-none" />)}
    </div>
  );
};
/** The row he is on, by controller, arrows or Tab. Its light shows only while he does not use the mouse. */
const useHere = (path: string) => ({
  "data-row": true,
  "data-here": useView("row") === path || undefined,
  onFocus: () => show("row", path),
});
const Field = ({ says, path, bare, children }: { says: string; path: string; bare: boolean; children: ReactNode }) => (
  <div
    role="group"
    aria-label={says}
    {...useHere(path)}
    className="group/field aim -mx-1.5 flex min-h-9 touch:min-h-11 items-center gap-3 rounded-lg px-1.5 group-data-wide/rows:mx-0 group-data-wide/rows:min-h-12 group-data-wide/rows:px-3 slim:group-data-wide/rows:flex-wrap slim:group-data-wide/rows:gap-y-1 slim:group-data-wide/rows:py-1.5"
  >
    {!bare && <span className="min-w-13 shrink-0 whitespace-nowrap">{says}</span>}
    <div className="flex min-w-0 flex-1 items-center justify-end gap-3 slim:group-data-wide/rows:basis-auto">
      {children}
    </div>
  </div>
);
const TOUCHES = 8000;
let owed: AbortController | null = null;
/** Safari copies only right after a touch, a click or a key, and a button of a controller is none of these. So the copy waits a moment for one. */
export const copy = (text: string, says = `Copied ${text}`): void => {
  owed?.abort();
  const write = async (): Promise<void> => {
    await navigator.clipboard.writeText(text);
    note({ symbol: "checkmark", says });
  };
  const lost = (e: unknown): void => {
    console.warn("not copied", String(e));
    note({ symbol: "xmark", says: "The browser did not let the page copy" });
  };
  write().catch((e: unknown) => {
    if (!(e instanceof DOMException && e.name === "NotAllowedError")) {
      lost(e);
      return;
    }
    const wait = (owed = new AbortController()),
      again = (): void => {
        wait.abort();
        write().catch(lost);
      };
    for (const kind of ["pointerup", "keydown"]) addEventListener(kind, again, { capture: true, signal: wait.signal });
    setTimeout(() => wait.abort(), TOUCHES);
    note({ symbol: "hand.tap", says: matchMedia("(pointer: coarse)").matches ? "Tap to copy" : "Click to copy" });
  });
};
const Pill = ({
  says,
  path,
  symbol,
  on,
  set,
}: {
  says: string;
  path: string;
  symbol: string;
  on: boolean;
  set: (on: boolean) => void;
}) => (
  <div {...useHere(path)} data-plain className="group/field aim -m-1 flex min-w-0 flex-1 rounded-xl p-1">
    <Toggle
      pressed={on}
      onPressedChange={set}
      className="h-7.5 min-w-0 flex-1 gap-1 rounded-lg border border-input bg-transparent! px-1! text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-96 aria-pressed:border-transparent aria-pressed:bg-primary! aria-pressed:text-primary-foreground touch:h-10 group-data-wide/rows:h-9 group-data-wide/rows:gap-1.5 group-data-wide/rows:text-sm"
    >
      <Sf name={symbol} className="size-3.5" />
      {says}
    </Toggle>
  </div>
);
const scenes = import.meta.glob<string>("./scenes/*.webp", { query: "?url", import: "default", eager: true });
/** The picture of a world, or nothing when the row is no world. */
export const sceneOf = (name: string): string | undefined => scenes[`./scenes/${name}.webp`];
const Scene = ({
  says,
  path,
  picture,
  on,
  set,
}: {
  says: string;
  path: string;
  picture: string;
  on: boolean;
  set: () => void;
}) => (
  <div {...useHere(path)} className="group/field aim flex min-w-0 flex-1 rounded-lg">
    <button
      type="button"
      aria-pressed={on}
      onClick={set}
      className="group/scene relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg bg-muted text-left outline-none transition-[scale] duration-120 ease-sheet active:scale-98 motion-reduce:transition-none"
    >
      <img
        src={sceneOf(picture)}
        alt=""
        width={480}
        height={270}
        draggable={false}
        className="aspect-video w-full object-cover"
      />
      <span className="flex h-10 items-center justify-between px-3 text-[.9375rem] slim:px-2 slim:text-xs font-semibold text-muted-foreground group-aria-pressed/scene:text-foreground">
        {says}
        {on && <Sf name="checkmark" className="size-4 text-tint" />}
      </span>
    </button>
  </div>
);
const percent = new Intl.NumberFormat("en", { style: "percent" });
/** It takes hold when it is let go: the slider itself grows with the page, and would run away under the pointer. */
const Share = ({
  says,
  low,
  high,
  step,
  value,
  path,
}: {
  says: string;
  low: number;
  high: number;
  step: number;
  value: number | undefined;
  path: string | undefined;
}) => {
  const [set, change] = useBoundProp<number>(value, path),
    [drawn, draw] = useState(set ?? low),
    one = (v: number | readonly number[]) => (typeof v === "number" ? v : v[0]);
  useEffect(() => {
    draw(set ?? low);
  }, [set, low]);
  return (
    <>
      <Slider
        aria-label={says}
        min={low}
        max={high}
        step={step}
        value={[drawn]}
        onValueChange={(v) => draw(one(v))}
        onValueCommitted={(v) => change(one(v))}
        className="flex-1 group-data-wide/rows:max-w-80"
      />
      <output className="w-17 shrink-0 text-right tabular-nums">{percent.format(drawn)}</output>
    </>
  );
};
type Day = [number, number] | null;
const Slide = ({
  props,
  path,
}: {
  props: {
    label?: string | null;
    min?: number | null;
    max?: number | null;
    step?: number | null;
    value?: number | null;
    day?: Day;
    months?: boolean | null;
    disabled?: boolean | null;
  };
  path: string | undefined;
}) => {
  const [value, set] = useBoundProp<number>(props.value ?? undefined, path),
    now = value ?? props.min ?? 0;
  const [rise, fall] = props.day ?? [0, 0],
    span = (h: number) => `${(h / (props.max ?? 100)) * 100}%`,
    up = now >= rise && now <= fall;
  return (
    <>
      <Slider
        aria-label={props.label ?? undefined}
        min={props.min ?? 0}
        max={props.max ?? 100}
        step={props.step ?? 1}
        value={[now]}
        onValueChange={(v) => set(Array.isArray(v) ? v[0] : v)}
        className="flex-1 group-data-wide/rows:max-w-80"
        disabled={props.disabled ?? false}
        {...(props.months
          ? {
              track: year,
              thumb: (
                <Sf name={SIGN[months[now - 1].season][0]} className={cn("size-4", SIGN[months[now - 1].season][1])} />
              ),
            }
          : {})}
        {...(props.day
          ? {
              track: `linear-gradient(90deg, #59627a ${span(rise)}, #ffc94d ${span(rise)} ${span(fall)}, #59627a ${span(fall)})`,
              thumb: (
                <Sf
                  name={up ? "sun.max.fill" : "moon.fill"}
                  className={cn("size-4", up ? "text-(--sunny)" : "text-(--moon)")}
                />
              ),
            }
          : {})}
      />
      <output
        className={cn("w-17 shrink-0 text-right tabular-nums transition-opacity", props.disabled && "opacity-50")}
      >
        {props.months ? months[now - 1].name : props.day ? clock(now) : now}
      </output>
    </>
  );
};
const Menu = ({
  label,
  items,
  value,
  waits,
  apart,
  set,
}: {
  label: string;
  items: { label: string; value: string }[];
  value: string;
  waits: Record<string, string>;
  apart: string[];
  set: (v: string) => void;
}) => {
  const [usual, rest] = offered(items, apart, waits, value),
    item = (o: { label: string; value: string }) => (
      <SelectItem key={o.value} value={o.value} disabled={o.value in waits} note={waits[o.value]}>
        {o.label}
      </SelectItem>
    );
  const layer = (on: boolean) => input.layer("menu", on);
  useEffect(() => () => layer(false), []);
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(v) => {
        if (v) set(v);
      }}
      onOpenChange={(open) => {
        if (open) layer(true);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) layer(false);
      }}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {usual.map(item)}
        {rest.length > 0 && <SelectSeparator />}
        {rest.map(item)}
      </SelectContent>
    </Select>
  );
};
export const { registry } = defineRegistry(catalog, {
  components: {
    Tabs: ({ props, bindings, children }) => {
      const [value, set] = useBoundProp<string>(props.value ?? undefined, bindings?.value);
      return (
        <Tabs value={value} onValueChange={(v) => set(String(v))} className="gap-3.5">
          <TabsList className="mx-auto h-8! flex-row! touch:h-10!">
            {props.tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="justify-center! px-3.5 text-xs font-semibold">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={value}>{children}</TabsContent>
        </Tabs>
      );
    },
    Grid: ({ props, children }) => (
      <div
        className={cn(
          "grid gap-x-9",
          props.columns === 2 && "sm:grid-cols-2",
          props.columns === 3 && "gap-x-6! md:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {children}
      </div>
    ),
    Stack: ({ children }) => <ul>{children}</ul>,
    Row: ({ props }) => <Row {...props} />,
    Stage: ({ children }) => <Stage>{children}</Stage>,
    Fingers: () => <Fingers />,
    Keyboard: () => <Keyboard />,
    Either: ({ children }) => {
      const [wide, narrow] = Children.toArray(children);
      return (
        <div className="@container">
          <div className="hidden @min-[58rem]:block">{wide}</div>
          <div className="@min-[58rem]:hidden">{narrow}</div>
        </div>
      );
    },
    Side: ({ props, children }) => <Side side={props.side}>{children}</Side>,
    Label: ({ props, children }) => <Label {...props}>{children}</Label>,
    Weather: () => <Weather />,
    Group: ({ props, children }) =>
      props.says === null ? (
        <div className="border-border py-1.5 not-first:border-t group-data-wide/rows:border-0 group-data-wide/rows:py-0">
          {children}
        </div>
      ) : (
        <section aria-label={props.says} className="mt-6 first:mt-0">
          <h3 className="mb-2 px-3 text-sm font-semibold text-muted-foreground">{props.says}</h3>
          <div className="divide-y divide-border rounded-xl bg-muted">{children}</div>
        </section>
      ),
    Scenes: ({ props, children }) => (
      <div role="group" aria-label={props.says} className="chooses flex gap-3 group-data-wide/rows:gap-5 slim:gap-2!">
        <Glide on="[aria-pressed=true]" className="frame" />
        {children}
      </div>
    ),
    Scene: ({ props, bindings }) => {
      const [value, set] = useBoundProp<string>(props.of ?? undefined, bindings?.of);
      return (
        <Scene
          says={props.says}
          path={props.path}
          picture={props.picture}
          on={value === props.is}
          set={() => set(props.is)}
        />
      );
    },
    Pills: ({ props, children }) => (
      <div
        role="group"
        aria-label={props.says}
        className="flex min-h-9 items-center gap-1.5 touch:min-h-12 group-data-wide/rows:gap-2.5 group-data-wide/rows:p-2.5"
      >
        {children}
      </div>
    ),
    Pill: ({ props, bindings }) => {
      const [value, set] = useBoundProp<boolean>(props.checked ?? undefined, bindings?.checked);
      return <Pill says={props.says} path={props.path} symbol={props.symbol} on={value ?? false} set={set} />;
    },
    Menu: ({ props, bindings }) => {
      const [value, set] = useBoundProp<string>(props.value ?? undefined, bindings?.value);
      return (
        <Menu
          label={props.label}
          items={props.items}
          value={value ?? ""}
          waits={props.waits ?? {}}
          apart={props.apart}
          set={set}
        />
      );
    },
    Field: ({ props, children }) => <Field {...props}>{children}</Field>,
    ToggleGroup: ({ props, bindings }) => {
      const [value, set] = useBoundProp<string>(props.value ?? undefined, bindings?.value);
      return (
        <ToggleGroup
          spacing={0}
          value={value ? [value] : []}
          onValueChange={([v]) => {
            if (v) set(v);
          }}
          className="chooses flex w-full rounded-lg bg-muted p-0.5 group-data-wide/rows:w-84"
        >
          <Glide on="[aria-pressed=true]" className="thumb" />
          {props.items.map((o) => (
            <ToggleGroupItem
              key={o.value}
              value={o.value}
              className="h-7 min-w-0 flex-auto rounded-[7px]! bg-transparent! px-1.5! text-xs font-semibold text-muted-foreground relative z-1 hover:text-foreground active:scale-96 aria-pressed:text-foreground touch:h-9"
            >
              {o.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      );
    },
    Slider: ({ props, bindings }) =>
      props.percent ? (
        <Share
          says={props.label ?? ""}
          low={props.min ?? 0}
          high={props.max ?? 1}
          step={props.step ?? 0.1}
          value={props.value ?? undefined}
          path={bindings?.value}
        />
      ) : (
        <Slide props={props} path={bindings?.value} />
      ),
    Switch: ({ props, bindings }) => {
      const [value, set] = useBoundProp<boolean>(props.checked ?? undefined, bindings?.checked);
      return (
        <Switch
          aria-label={props.label}
          checked={value ?? false}
          onCheckedChange={set}
          className="data-checked:bg-[#34c759]"
        />
      );
    },
    Game: () => <Round />,
    Stats: ({ children }) => <Stats>{children}</Stats>,
    Head: ({ props }) => (
      <div
        className={cn(
          "flex items-baseline gap-1 whitespace-nowrap text-muted-foreground",
          !props.first && "justify-end gap-1.5 group-data-large/stats:mr-6",
        )}
      >
        {props.first ? (
          <>
            <b
              className="min-w-[2ch] text-right text-base leading-5 font-semibold text-foreground group-data-large/stats:text-lg group-data-large/stats:leading-5 group-data-large/stats:tracking-tight"
              ref={bind(props.name)}
            />
            {props.says}
          </>
        ) : (
          <>
            {props.says}
            <b className="font-semibold text-foreground" ref={bind(props.name)} />
          </>
        )}
      </div>
    ),
    Frames: () => (
      <canvas
        ref={bind("frames")}
        width={480}
        height={96}
        className="h-5 w-24 thumbs:h-4 thumbs:w-14 thumbs:group-data-large/stats:h-4 thumbs:group-data-large/stats:w-full thumbs:group-data-large/stats:my-0.5 text-foreground group-data-large/stats:col-span-2 group-data-large/stats:my-1 group-data-large/stats:h-6 group-data-large/stats:w-full"
      />
    ),
    Copies: ({ props }) => (
      <div className="pointer-events-auto col-span-2 -mr-1 flex thumbs:hidden flex-col items-end">
        {props.all.map(({ says, name }) => (
          <button
            key={name}
            type="button"
            aria-label={says}
            title={says}
            ref={bind(name)}
            onClick={(e) => copy(e.currentTarget.textContent)}
            className="cursor-pointer rounded-sm px-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          />
        ))}
      </div>
    ),
    Reading: ({ props }) => (
      <div
        className={cn(
          "col-span-2 flex justify-between gap-3 has-[b:empty]:hidden",
          props.starts && "mt-1 border-t pt-1",
          "thumbs:hidden",
        )}
      >
        <span className="text-muted-foreground">{props.says}</span>
        <b className="text-right font-medium whitespace-pre-line" ref={bind(props.name)} />
      </div>
    ),
  },
});
