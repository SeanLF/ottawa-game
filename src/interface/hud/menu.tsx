import { Renderer } from "@json-render/react";
import { cn } from "cn";
import {
  Fragment,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PadKey } from "../../base/contracts/controls.ts";
import { TABS, type Tab } from "../../base/contracts/tabs.ts";
import { logos } from "../../base/controls/gamepad-types.ts";
import { said, since } from "../../base/core/chat-messages.ts";
import { cheat } from "../../base/core/cheat-code.ts";
import { post } from "../../base/core/toast-queue.ts";
import { show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { handheld } from "../../base/quality/settings.ts";
import { shelf } from "../../play/police/garage-storage.ts";
import { owned, type Ware } from "../../play/shops/rules.ts";
import { Bag, Balance, Mine, usePurse } from "../../play/shops/ware-tile.tsx";
import { skills } from "../../play/skills/index.ts";
import { given } from "../../play/skills/rules.ts";
import { Tricks } from "../../play/tricks/trick-list.tsx";
import {
  aboutOf,
  barred,
  eachOf,
  isHeld,
  keyOf,
  lit,
  missing,
  nameOf,
  numberOf,
  resting,
  seenAs,
  slotsOf,
  unmet,
  wheel,
} from "../command-wheel/index.ts";
import { wayTo } from "../command-wheel/slot-waypoint.ts";
import { pages, type Slot } from "../command-wheel/slots.ts";
import { reads, up } from "./credits.ts";
import { rove, wayOf } from "./focus-navigation.ts";
import { Game, You } from "./game-page.tsx";
import { Sf } from "./glyphs.tsx";
import { Honours } from "./honours.tsx";
import { type Leads, type Move, promised, useCan } from "./menu-actions.ts";
import { Music } from "./music.tsx";
import type { Deeds } from "./overlay.tsx";
import { type Inside as InsidePage, Page, Panel } from "./page.tsx";
import { Palette } from "./palette.tsx";
import { Sections } from "./sections.tsx";
import { aboutRow, EaseRows, WorldRows } from "./settings.tsx";
import { Cap, Hint, useThumbs } from "./stick-navigation.tsx";
import { NAMES } from "./tabs.ts";
import { Button } from "./ui/button.tsx";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog.tsx";
import { Kbd } from "./ui/kbd.tsx";
import { Progress } from "./ui/progress.tsx";
import { Glide } from "./ui/sliding-highlight.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs.tsx";
import { registry, sceneOf } from "./ui-registry.tsx";
import { makeSpec } from "./ui-spec.ts";
import { factsOf } from "./vehicle-stats.ts";
import { bind, useView } from "./view.ts";
import words from "./welcome.json" with { type: "json" };

const LEADS: Record<Tab, Leads> = {
    game: "tiles",
    you: "tiles",
    things: "tiles",
    skills: "scroll",
    words: "tiles",
    feats: "tiles",
    music: "tiles",
    city: "rows",
    ease: "rows",
    help: "scroll",
  },
  leadsOf = (tab: Tab, page: string): Leads => (reads(page) ? "scroll" : LEADS[tab]);
const MOVES: Record<Move, { says: string; keys: readonly string[]; buttons: readonly PadKey[] }> = {
  choose: { says: "Choose", keys: ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"], buttons: ["Gamepad_Left2D"] },
  steer: { says: "Choose", keys: ["ArrowUp", "ArrowDown"], buttons: ["Gamepad_DPad_Up", "Gamepad_DPad_Down"] },
  change: { says: "Change", keys: ["ArrowLeft", "ArrowRight"], buttons: ["Gamepad_DPad_Left", "Gamepad_DPad_Right"] },
  open: { says: "Select", keys: ["Enter"], buttons: ["Gamepad_FaceButton_Bottom"] },
  scroll: { says: "Scroll", keys: [], buttons: ["Gamepad_Right2D"] },
};
const isAway = (s: Slot) => lit(s) && Boolean((s.hand && s.hand !== "empty") || (s.set?.ride && s.set.ride !== "walk"));
const verb = (s: Slot): string =>
  isAway(s)
    ? s.hand
      ? "Put away"
      : "Get off"
    : lit(s)
      ? "In use"
      : s.hand
        ? s.hand === "empty"
          ? "Put everything away"
          : "Take out"
        : s.set?.ride
          ? s.set.ride === "walk"
            ? "Walk"
            : "Ride"
          : s.set?.fly
            ? "Fly"
            : s.found
              ? "Bring it here"
              : s.set?.game
                ? s.set.game === "none"
                  ? "Stop the game"
                  : "Play"
                : "Open";
const Tile = ({
  s,
  number,
  at,
  look,
  take,
}: {
  s: Slot;
  number: number;
  at: boolean;
  look: (s: Slot) => void;
  take: (s: Slot) => void;
}) => {
  const wants = barred(s),
    on = lit(s),
    picture = seenAs(s),
    lacks = unmet(s),
    dead = lacks && !wayTo(s),
    As = dead ? "div" : "button";
  return (
    <As
      {...(dead ? { "data-stop": true, tabIndex: -1 } : { type: "button", onClick: () => take(s) })}
      data-tile
      aria-current={on || undefined}
      aria-disabled={(!dead && (wants !== null || lacks)) || undefined}
      aria-label={`${nameOf(s)}${lacks ? ", not found yet" : wants ? `, needs ${wants.toLowerCase()}` : on ? ", in use" : ""}`}
      onPointerEnter={() => look(s)}
      onFocus={() => look(s)}
      className={cn(
        "group/tile relative flex flex-col items-center rounded-2xl bg-muted px-2 pt-3 pb-2.5 text-center text-foreground outline-none",
        !dead && "transition-[scale] duration-120 ease-sheet active:scale-97 motion-reduce:transition-none",
        at && !dead && "bg-pressed",
        (wants || lacks) && "bg-transparent ring-1 ring-border ring-inset",
        "in-data-[by=keys]:focus:z-1 in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing",
      )}
    >
      <span className="grid aspect-square w-full max-w-26 place-items-center">
        {picture ? (
          <img
            src={picture}
            alt=""
            draggable={false}
            className={cn(
              "size-full object-contain",
              lacks ? "[filter:brightness(0)_invert(1)_opacity(.2)]" : wants && "[filter:grayscale(1)_opacity(.38)]",
            )}
          />
        ) : (
          <Sf name={s.symbol} className="size-10" />
        )}
      </span>
      <span
        className={cn(
          "mt-1.5 grid h-9 place-items-center text-sm leading-4 font-semibold text-balance",
          (wants || lacks) && "text-muted-foreground",
        )}
      >
        {nameOf(s)}
      </span>
      {on && (
        <span className="absolute top-2 left-2 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white">
          <Sf name="checkmark" className="size-3.5" />
        </span>
      )}
      {wants && <Sf name="lock.fill" className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />}
      {number > 0 && (
        <Kbd className="absolute top-2 right-2 h-5.5 min-w-5.5 rounded-full bg-[color-mix(in_srgb,var(--background)_70%,transparent)]">
          {number}
        </Kbd>
      )}
    </As>
  );
};
const LEAD =
  "lit mt-6 h-11 w-full shrink-0 gap-2.5 rounded-full bg-background! text-[.9375rem] font-semibold text-foreground! hover:bg-white/90! disabled:bg-white/20! disabled:text-[#f5f5f7]! disabled:opacity-100";
const Detail = ({ s, take }: { s: Slot; take: (s: Slot) => void }) => {
  const wants = barred(s),
    picture = seenAs(s),
    facts = factsOf(s),
    still = lit(s) && !isAway(s),
    mouse = useView("device") === "mouse",
    key = numberOf(useView("quick"), s),
    way = unmet(s) ? wayTo(s) : null;
  if (unmet(s))
    return (
      <Panel
        title={nameOf(s)}
        line={s.where ?? ""}
        art={
          <div className="relative min-h-24 w-full shrink basis-68 bg-[radial-gradient(closest-side,#ffffff26,#fff0)]">
            {picture && (
              <img
                src={picture}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-contain [filter:brightness(0)_invert(1)_opacity(.28)]"
              />
            )}
          </div>
        }
      >
        {way ? (
          <Button size="lg" onClick={() => take(s)} className={LEAD}>
            {"to" in way ? "Take me there" : "Bring one here"}
            <Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} />
          </Button>
        ) : (
          <p className="mt-5 text-[.9375rem] leading-5">Take one to unlock it permanently.</p>
        )}
      </Panel>
    );
  return (
    <Panel
      title={nameOf(s)}
      line={aboutOf(s)}
      art={
        <div className="relative min-h-24 w-full shrink basis-68 bg-[radial-gradient(closest-side,#ffffff26,#fff0)]">
          {picture ? (
            <img
              src={picture}
              alt=""
              draggable={false}
              className={cn("absolute inset-0 size-full object-contain", wants && "[filter:grayscale(1)_opacity(.5)]")}
            />
          ) : (
            <Sf name={s.symbol} className="absolute inset-0 m-auto size-24" />
          )}
        </div>
      }
    >
      {facts.length > 0 && (
        <dl className="mt-5 grid gap-3">
          {facts.map((f) => (
            <div key={f.says}>
              <div className="mb-1.5 flex justify-between text-sm">
                <dt className="font-medium">{f.says}</dt>
                <dd className="text-muted-foreground tabular-nums">{f.text}</dd>
              </div>
              <Progress value={Math.round(f.share * 100)} aria-label={f.says} />
            </div>
          ))}
        </dl>
      )}
      {wants ? (
        <p className="mt-6 flex items-center gap-2.5 text-[.9375rem] leading-5">
          <Sf name={s.hand ? "lock.fill" : "snowflake"} className="size-5 shrink-0" />
          {s.hand
            ? isHeld()
              ? "Not while you are held."
              : `Needs ${wants.toLowerCase()} on this ride.`
            : `Needs ${wants.toLowerCase()}. Choose a winter month in World.`}
        </p>
      ) : (
        <Button size="lg" disabled={still} onClick={() => take(s)} className={LEAD}>
          {verb(s)}
          {!still && <Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} />}
        </Button>
      )}
      {mouse && (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {key ? `Key ${key}. Press another number to change it` : "Press 1 to 8 to give it a key"}
        </p>
      )}
    </Panel>
  );
};
const listed = (all: string[]): string =>
  all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)?.toLowerCase()}`;
const SHOPS = "From the shops";
const Things = ({ inside, take }: { inside: InsidePage; take: (s: Slot) => void }) => {
  const quick = useView("quick"),
    mouse = useView("device") === "mouse",
    mine = owned(usePurse().goods),
    [chose, go] = useState(""),
    [key, turnTo] = useState(""),
    [ware, seeWare] = useState<Ware | null>(null);
  useView("hand");
  useSyncExternalStore(cheat.heard, () => cheat.on);
  useSyncExternalStore(world.on, world.get);
  const shown = pages.flatMap(({ says, carried }, n) => {
      const slots = [...slotsOf(n), ...missing(n)].flatMap(eachOf);
      return carried && slots.length ? [{ says, slots, rests: resting(n) }] : [];
    }),
    names = [...shown.map(({ says }) => says), ...(mine.length ? [SHOPS] : [])],
    first = shown.find(({ slots }) => slots.some((s) => lit(s) && s.id !== "hands"))?.says ?? names[0],
    says = names.includes(chose) ? chose : first,
    page = shown.find((one) => one.says === says),
    at = page && (page.slots.find((s) => keyOf(s) === key) ?? page.slots.find(lit) ?? page.slots[0]),
    bought = page ? null : (mine.find((w) => w === ware) ?? mine[0]),
    over = at?.id ?? null;
  useEffect(() => {
    wheel.over(over);
    return () => wheel.over(null);
  }, [over]);
  return (
    <Page inside={inside} aside={bought ? <Mine w={bought} /> : at && <Detail s={at} take={take} />}>
      <Sections items={names.map((value) => ({ value, label: value }))} now={says} go={go} inside={inside} />
      {page ? (
        <section aria-label={says} className="mb-7">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2.5">
            {page.slots.map((s) => (
              <Tile
                key={keyOf(s)}
                s={s}
                at={s === at}
                number={mouse ? numberOf(quick, s) : 0}
                look={(one) => turnTo(keyOf(one))}
                take={take}
              />
            ))}
          </div>
          {page.rests.length > 0 && (
            <p className="mt-2.5 text-sm text-muted-foreground">
              {listed(page.rests.map(nameOf))} {page.rests.length > 1 ? "come" : "comes"} with the{" "}
              {barred(page.rests[0])?.toLowerCase()}.
            </p>
          )}
        </section>
      ) : (
        <Bag at={bought} look={seeWare} />
      )}
    </Page>
  );
};
const SIGNS: Record<string, string> = {
  now: "clock.fill",
  month: "calendar",
  hour: "moon.fill",
  transit: "tram.fill",
  cars: "car.fill",
  bikes: "bicycle",
  people: "figure.walk",
  camera: "eye.fill",
  game: "gamecontroller.fill",
  mounties: "shield.fill",
  crime: "theatermasks.fill",
  vibration: "iphone.radiowaves.left.and.right",
  size: "textformat.size",
  loud: "speaker.wave.2.fill",
  music: "music.note.list",
  contrast: "circle.lefthalf.filled",
  colours: "eyedropper.halffull",
  status: "heart.fill",
  chart: "location.fill",
  radio: "music.note",
  tongue: "bubble.left.fill",
};
const AboutRow = () => {
  const { says, line, last } = aboutRow(useView("row")),
    scene = sceneOf(last);
  return says ? (
    <Panel
      title={says}
      line={line}
      art={
        scene ? (
          <img src={scene} alt="" draggable={false} className="aspect-4/3 w-full rounded-xl object-cover" />
        ) : (
          <Sf name={SIGNS[last] ?? "gamecontroller.fill"} className="my-3 size-16" />
        )
      }
    />
  ) : null;
};
const Words = ({ open }: { open: Deeds["open"] }) => {
  const words = useSyncExternalStore(said.on, said.get),
    now = Date.now();
  if (!words.length)
    return (
      <div className="grid min-h-[55dvh] place-content-center justify-items-center gap-1 text-center">
        <Sf name="bubble.left.fill" className="mb-4 size-14 opacity-35" />
        <p className="text-lg font-semibold">No messages yet</p>
        <p className="text-[.9375rem] text-muted-foreground">Messages appear here.</p>
      </div>
    );
  return (
    <>
      {words.map((w) => {
        const { to } = w,
          all = (
            <>
              <p className="min-w-0 flex-1 text-[.9375rem] leading-5.5 text-pretty">
                {w.line ? (
                  <>
                    <b className="block font-semibold">{w.title}</b>
                    <span className="text-sm leading-4.5">{w.line}</span>
                  </>
                ) : (
                  w.title
                )}
              </p>
              <time className="shrink-0 text-xs text-muted-foreground tabular-nums">{since(w.at, now)}</time>
              <Sf name="chevron.right" className={cn("size-3.5 opacity-50", !to && "invisible")} />
            </>
          ),
          row = "-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-xl px-3 py-3 text-left";
        return (
          <div key={`${w.title}${w.line}`} className="border-b border-border last:border-0">
            {to ? (
              <button
                type="button"
                onClick={() => open(to)}
                className={cn(
                  row,
                  "outline-none hover:bg-pressed in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing",
                )}
              >
                {all}
              </button>
            ) : (
              <div
                data-stop
                tabIndex={-1}
                className={cn(row, "outline-none in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing")}
              >
                {all}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};
const Skills = () => {
  const about = useView("about"),
    here = useRef<HTMLLIElement>(null);
  useSyncExternalStore(skills.on, skills.get);
  useEffect(() => {
    const frame = requestAnimationFrame(() => here.current?.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(frame);
  }, [about]);
  return (
    <ul className="grid gap-2.5 md:grid-cols-2">
      {skills.all.map((s) => {
        const { at, share } = skills.level(s.id);
        return (
          <li
            key={s.id}
            ref={s.id === about ? here : null}
            className={cn("flex gap-3 rounded-xl p-3.5", s.id === about ? "bg-pressed" : "bg-muted")}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-lg",
                at ? "bg-primary text-primary-foreground" : "bg-foreground/8 text-muted-foreground",
              )}
            >
              <Sf name={s.symbol} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-3 text-[.9375rem] leading-5 font-semibold">
                {s.says}
                <span className="text-sm font-normal text-muted-foreground tabular-nums">
                  {at === skills.most ? "Mastered" : at ? `Level ${at}` : "Not yet"}
                </span>
              </p>
              <Progress value={Math.round(share * 100)} aria-label={`${s.says}, to the next level`} className="mt-2" />
              <p className="mt-2 text-sm leading-4.5 text-pretty">{at ? given(s, at) : s.how}</p>
              {at > 0 && <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{s.how}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
};
const Helps = () => {
  const device = useView("device"),
    family = useView("family"),
    touchpad = useView("touchpad"),
    tab = useView("tab"),
    spec = useMemo(() => makeSpec(device === "touch", family, touchpad)("sheet"), [device, family, touchpad]);
  return (
    <>
      {device === "mouse" && tab === "pad" && (
        <p className="mb-5 flex items-center gap-3 rounded-xl bg-muted px-4 py-3 text-[.9375rem] leading-5">
          <Sf name="gamecontroller.fill" className="size-5.5 shrink-0" />
          {words.pad}
        </p>
      )}
      {handheld && family === "playstation" && device === "pad" && tab === "pad" && (
        <p className="mb-5 flex items-center gap-3 rounded-xl bg-muted px-4 py-3 text-[.9375rem] leading-5">
          <Sf name="speaker.slash.fill" className="size-5.5 shrink-0" />
          No sound from the iPad or iPhone? A cable sends it to the controller. Connect with Bluetooth instead.
        </p>
      )}
      <Tricks />
      <Renderer spec={spec} registry={registry} />
    </>
  );
};
const coded = (way: readonly [number, number]): void => {
  if (cheat.push(way))
    post(
      cheat.on
        ? {
            title: "Everything, everywhere",
            line: "Every weapon and ride in every city. The same code takes it back.",
            symbol: "lock.open.fill",
          }
        : { title: "Back in its own time", line: "Each city shows only what it has.", symbol: "lock.fill" },
    );
};
const Foot = ({ tab, inside, deeds }: { tab: Tab; inside: InsidePage; deeds: Deeds }) => {
  const page = useView("page"),
    pad = useView("device") === "pad",
    leads = leadsOf(tab, page),
    moves = promised(leads, useCan(`${tab} ${page}`, inside));
  const own = (action: string, says: string, symbol: string, run: () => void) => (
    <Button variant="ghost" onClick={run} className="h-9 gap-2 rounded-full px-3 text-sm font-normal">
      <Hint action={action} or={symbol} />
      {says}
    </Button>
  );
  const tip = (says: string, keys: readonly string[], buttons: readonly PadKey[]) => (
    <li className="flex items-center gap-2">
      <Cap keys={keys} buttons={buttons} />
      {says}
    </li>
  );
  return (
    <footer className="flex h-16 shrink-0 items-center justify-between gap-6 border-t border-border max-lg:hidden low:hidden">
      <div className="-ml-3 flex">
        {own("guide", "Show me around", "figure.walk", deeds.lesson.start)}
        {own("tell", "Send feedback", "square.and.pencil", deeds.tell)}
        {own("link", "Copy a link", "location.fill", deeds.link)}
      </div>
      <ul className="flex gap-5 text-sm text-muted-foreground thumbs:hidden max-lg:hidden">
        {moves.map((m) => {
          const { says, keys, buttons } = MOVES[m],
            arrows = m === "scroll" && leads === "scroll" ? ["ArrowUp", "ArrowDown"] : keys;
          return (pad ? buttons : arrows).length > 0 && <Fragment key={m}>{tip(says, arrows, buttons)}</Fragment>;
        })}
        {tip("Close", ["Escape"], ["Gamepad_FaceButton_Right"])}
      </ul>
    </footer>
  );
};
export const stands = (deeds: Deeds, { tab, id }: { tab: Tab; id?: string }): void => {
  deeds.sheet(tab);
  if (!id) return;
  show("row", id);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      show("row", id);
      document.querySelector(".menu [data-here]")?.scrollIntoView({ block: "center" });
    }),
  );
};
const Inside = ({ tab, inside, deeds }: { tab: Tab; inside: InsidePage; deeds: Deeds }) => {
  const go = useCallback(
    (by: number) => deeds.sheet(TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length]),
    [tab, deeds],
  );
  const page = useView("page"),
    device = useView("device"),
    family = useView("family");
  useEffect(() => {
    document.querySelector(".chooses [data-active]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab]);
  useThumbs({ page: `${tab} ${page}`, inside, leads: leadsOf(tab, page), turn: go, felt: coded });
  const take = (s: Slot): void => {
    if (unmet(s)) {
      const way = wayTo(s);
      if (!way) return;
      if ("to" in way) {
        deeds.visit(...way.to);
        return;
      }
      deeds.sheet("none");
      shelf.lends = way.lend;
      return;
    }
    if (barred(s)) return;
    deeds.sheet("none");
    wheel.choose(s);
  };
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => deeds.sheet(v as Tab)}
      className="mx-auto h-full w-full max-w-[84rem] gap-0 px-9 max-sm:px-4"
    >
      <header className="flex shrink-0 items-center gap-3 pt-6 pb-3 max-lg:flex-wrap max-lg:gap-y-2 max-lg:pt-4 low:flex-nowrap low:pt-3 low:pb-1.5">
        <DialogTitle className="sr-only">{NAMES[tab].says}</DialogTitle>
        <span className="contents max-lg:hidden low:hidden">
          <Hint action="lasttab" />
        </span>
        <TabsList
          variant="line"
          className="chooses h-10! min-w-0 justify-start gap-1 overflow-x-auto px-0 py-0 [scrollbar-width:none] max-lg:order-last max-lg:w-full low:order-none low:w-auto low:flex-1"
        >
          <Glide on="[data-active]" className="thumb rounded-full! bg-pressed! shadow-none!" />
          {TABS.map((one) => (
            <TabsTrigger
              key={one}
              value={one}
              aria-label={NAMES[one].says}
              className="h-10! flex-none scroll-mx-10 gap-2 rounded-full px-4 text-[.9375rem] font-semibold relative z-1 bg-transparent! after:hidden data-active:text-foreground! max-wide:px-3"
            >
              <Sf
                name={one === "help" && device === "pad" ? logos[family] : NAMES[one].symbol}
                className={"size-4.5 wide:hidden"}
              />
              <span className={cn(one !== tab && "max-wide:hidden")}>{NAMES[one].says}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <span className="contents max-lg:hidden low:hidden">
          <Hint action="nexttab" />
        </span>
        <span className="flex-1 low:hidden" />
        <Palette go={(to) => stands(deeds, to)} />
        <Balance />
        <Button
          variant="ghost"
          aria-label="Close"
          onClick={() => deeds.sheet("none")}
          className="size-10 rounded-full bg-muted"
        >
          <Sf name="xmark" className="size-5" />
        </Button>
      </header>
      <TabsContent value={tab} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {tab === "game" && (
          <Page inside={inside}>
            <Game go={() => deeds.sheet("none")} around={deeds.lesson.start} link={deeds.link} />
          </Page>
        )}
        {tab === "you" && <You inside={inside} />}
        {tab === "things" && <Things inside={inside} take={take} />}
        {tab === "skills" && (
          <Page inside={inside}>
            <Skills />
          </Page>
        )}
        {tab === "words" && (
          <Page inside={inside}>
            <div className="mx-auto max-w-176">
              <Words open={deeds.open} />
            </div>
          </Page>
        )}
        {tab === "feats" && <Honours inside={inside} />}
        {tab === "music" && (
          <Music inside={inside} className="mx-auto mb-4 w-full max-w-5xl flex-1 rounded-3xl bg-background" />
        )}
        {tab === "city" && (
          <Page inside={inside} aside={<AboutRow />}>
            <WorldRows wide />
          </Page>
        )}
        {tab === "ease" && (
          <Page inside={inside} aside={<AboutRow />}>
            <EaseRows />
          </Page>
        )}
        {tab === "help" && (
          <Page inside={inside}>
            <Helps />
          </Page>
        )}
      </TabsContent>
      <Foot tab={tab} inside={inside} deeds={deeds} />
    </Tabs>
  );
};
const DUSK = bind("dusk");
export const Menu = ({ deeds }: { deeds: Deeds }) => {
  const sheet = useView("sheet"),
    popup = useRef<HTMLDivElement>(null),
    inside = useRef<HTMLDivElement>(null),
    tab = TABS.find((one) => one === sheet) ?? null,
    last = useRef<Tab>("game"),
    page = useView("page");
  useEffect(() => {
    if (tab) last.current = tab;
  }, [tab]);
  const keys = (e: KeyboardEvent): void => {
    const way = wayOf(e.nativeEvent),
      all = inside.current,
      from = e.target as HTMLElement;
    if (way && !e.repeat) coded(way);
    if (
      !way ||
      !tab ||
      !all ||
      e.defaultPrevented ||
      !e.currentTarget.contains(from) ||
      (from.closest("[role=tablist]") && way[0])
    )
      return;
    if (leadsOf(tab, page) === "tiles") {
      e.preventDefault();
      rove(all, way);
      return;
    }
    if (all.contains(from)) return;
    e.preventDefault();
    (all.querySelector<HTMLElement>("[data-here] :is(button, input, [role=switch])") ?? all).focus({
      preventScroll: true,
    });
  };
  return (
    <Dialog
      open={tab !== null}
      onOpenChange={(open) => {
        if (open) return;
        if (page) show("page", up(page));
        else deeds.sheet("none");
      }}
      onOpenChangeComplete={(open) => {
        if (!open) show("row", "");
      }}
    >
      <DialogContent
        ref={popup}
        showCloseButton={false}
        onKeyDown={keys}
        initialFocus={() => (popup.current?.contains(document.activeElement) ? false : popup.current)}
        className="menu inset-0 top-0! left-0! block h-dvh max-w-none! translate-0! rounded-none bg-[#0c0f12] pt-[env(safe-area-inset-top)] pr-[var(--side-r)] pb-[env(safe-area-inset-bottom)] pl-[var(--side-l)] shadow-none! data-ending-style:scale-100 data-starting-style:scale-102"
      >
        <canvas ref={DUSK} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full" />
        <i aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-(--well)" />
        <Inside tab={tab ?? last.current} inside={inside} deeds={deeds} />
      </DialogContent>
    </Dialog>
  );
};
