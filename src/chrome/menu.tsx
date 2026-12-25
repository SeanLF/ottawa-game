import { Renderer } from "@json-render/react";
import { cn } from "cn";
import { type KeyboardEvent, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { input, layered, type PadKey } from "../controls";
import { keyOn } from "../controls/family.ts";
import { feats, honours } from "../feats";
import { skills } from "../skills";
import { given } from "../skills/rules.ts";
import { barred, lit, wheel } from "../wheel";
import { pictureOf } from "../wheel/pictures.ts";
import { pages, type Slot } from "../wheel/slots.ts";
import { world } from "../world";
import { factsOf } from "./facts.ts";
import { cap, PadGlyph, Sf } from "./glyphs";
import type { Deeds } from "./overlay";
import { registry, sceneOf } from "./parts";
import { rove, wayOf } from "./rove.ts";
import { said, since } from "./said.ts";
import { aboutRow, EaseRows, WorldRows } from "./settings";
import { makeSpec } from "./spec";
import { push, rest } from "./split.ts";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { Kbd } from "./ui/kbd";
import { Progress } from "./ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { show, type Tab, TABS, useFrame, useView } from "./view";

const NAMES: Record<Tab, { says: string; symbol: string }> = {
  things: { says: "Inventory", symbol: "bag.fill" }, skills: { says: "Skills", symbol: "chart.bar.fill" }, words: { says: "Messages", symbol: "bubble.left.fill" }, feats: { says: "Achievements", symbol: "trophy.fill" },
  city: { says: "World", symbol: "sun.max.fill" }, ease: { says: "Size and colour", symbol: "textformat.size" }, help: { says: "Controls", symbol: "gamecontroller.fill" },
};
/** These two choose by rows and change a value to the side, so they steer themselves. */
const STEERED: readonly Tab[] = ["city", "ease"], SPEED = 1100, inMenu = layered("sheet");
const byKeys = () => document.documentElement.dataset.by === "keys";
/** Keys on a keyboard, buttons on a controller, nothing on a touch screen. */
const Cap = ({ keys, buttons }: { keys: readonly string[]; buttons: readonly PadKey[] }) => {
  const device = useView("device");
  if (device === "touch" || !(device === "pad" ? buttons : keys).length) return null;
  return <span className="flex gap-1">{device === "pad" ? buttons.map((k) => <PadGlyph key={k} k={k} className="size-6" />) : keys.map((k) => <Kbd key={k} className="h-6 min-w-6 rounded-md">{cap(k)}</Kbd>)}</span>;
};
/** The key or the button of the menu itself; what stands under it keeps its own. */
const Hint = ({ action }: { action: string }) => { const c = inMenu.find((one) => one.action === action), k = keyOn(useView("family"), c?.gamepad); return <Cap keys={c?.keyboard.slice(0, 1) ?? []} buttons={k ? [k] : []} />; };

type Inside = RefObject<HTMLDivElement | null>;
/** One page: what there is to choose on the left, and on the right, large, what he is on. */
const Page = ({ inside, aside, children }: { inside: Inside; aside?: ReactNode; children: ReactNode }) => (
  <div className={cn("grid min-h-0 flex-1 gap-x-10", aside && "lg:grid-cols-[minmax(0,1fr)_20.5rem]")}>
    <div ref={inside} tabIndex={-1} className="-mx-4 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-14 scroll-pt-14 scroll-pb-18 outline-none [mask-image:linear-gradient(#0000,#000_.75rem,#000_calc(100%-3.5rem),#0000)]">{children}</div>
    {aside && <aside className="min-h-0 pt-3 pb-6 max-lg:hidden">{aside}</aside>}
  </div>
);
const Panel = ({ art, title, line, children }: { art: ReactNode; title: string; line: string; children?: ReactNode }) => (
  <div className="flex max-h-full flex-col overflow-y-auto rounded-3xl bg-muted p-6">
    {art}
    <h3 className="mt-4 text-2xl leading-7 font-bold tracking-tight">{title}</h3>
    <p className="mt-1.5 text-[.9375rem] leading-5.5 text-pretty text-muted-foreground">{line}</p>
    {children}
  </div>
);

const isAway = (s: Slot) => lit(s) && Boolean((s.hand && s.hand !== "empty") || (s.set?.ride && s.set.ride !== "walk"));
const verb = (s: Slot): string => isAway(s) ? (s.hand ? "Put away" : "Get off") : lit(s) ? "In use" : s.hand ? (s.hand === "empty" ? "Put everything away" : "Take out") : s.set?.ride ? (s.set.ride === "walk" ? "Walk" : "Ride") : s.set?.fly ? "Fly" : s.set?.game ? (s.set.game === "none" ? "Stop the game" : "Play") : "Open";
const Tile = ({ s, number, at, look, take }: { s: Slot; number: number; at: boolean; look: (s: Slot) => void; take: (s: Slot) => void }) => {
  const wants = barred(s), on = lit(s), picture = pictureOf(s.id);
  return (
    <button type="button" data-tile aria-current={on || undefined} aria-disabled={wants !== null || undefined} aria-label={`${s.says}${wants ? `, needs ${wants.toLowerCase()}` : on ? ", in use" : ""}`} onClick={() => take(s)} onPointerEnter={() => look(s)} onFocus={() => look(s)}
      className={cn("group/tile relative flex flex-col items-center rounded-2xl bg-muted px-2 pt-3 pb-2.5 text-center text-foreground outline-none transition-[scale,background-color,box-shadow] duration-150 ease-sheet active:scale-97 motion-reduce:transition-none", at && "bg-pressed", wants && "bg-transparent ring-1 ring-border ring-inset", "in-data-[by=keys]:focus:z-1 in-data-[by=keys]:focus:scale-108 in-data-[by=keys]:focus:bg-hover in-data-[by=keys]:focus:shadow-[0_14px_40px_#0008]")}>
      <span className="grid aspect-square w-full max-w-26 place-items-center">{picture ? <img src={picture} alt="" draggable={false} className={cn("size-full object-contain", wants && "[filter:grayscale(1)_opacity(.38)]")} /> : <Sf name={s.symbol} className="size-10" />}</span>
      <span className={cn("mt-1.5 grid h-9 place-items-center text-sm leading-4 font-semibold text-balance", wants && "text-muted-foreground")}>{s.says}</span>
      {on && <span className="absolute top-2 left-2 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white"><Sf name="checkmark" className="size-3.5" /></span>}
      {wants && <Sf name="snowflake" className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />}
      {number >= 0 && <Kbd className="absolute top-2 right-2 h-5.5 min-w-5.5 rounded-md">{number + 1}</Kbd>}
    </button>
  );
};
const Detail = ({ s, take }: { s: Slot; take: (s: Slot) => void }) => {
  const wants = barred(s), picture = pictureOf(s.id), facts = factsOf(s), still = lit(s) && !isAway(s), mouse = useView("device") === "mouse", key = useView("quick").indexOf(s.id);
  return (
    <Panel title={s.says} line={s.about} art={<div className="relative min-h-24 w-full shrink basis-68 bg-[radial-gradient(closest-side,#ffffff26,#fff0)]">{picture ? <img src={picture} alt="" draggable={false} className={cn("absolute inset-0 size-full object-contain", wants && "[filter:grayscale(1)_opacity(.5)]")} /> : <Sf name={s.symbol} className="absolute inset-0 m-auto size-24" />}</div>}>
      {facts.length > 0 && <dl className="mt-5 grid gap-3">{facts.map((f) => <div key={f.says}><div className="mb-1.5 flex justify-between text-sm"><dt className="font-medium">{f.says}</dt><dd className="text-muted-foreground tabular-nums">{f.text}</dd></div><Progress value={Math.round(f.share * 100)} aria-label={f.says} /></div>)}</dl>}
      {wants ? <p className="mt-6 flex items-center gap-2.5 text-[.9375rem] leading-5"><Sf name="snowflake" className="size-5 shrink-0" />Needs {wants.toLowerCase()}. Choose a winter month in World.</p>
        : <Button size="lg" disabled={still} onClick={() => take(s)} className="lit mt-6 h-11 w-full shrink-0 gap-2.5 rounded-full bg-background! text-[.9375rem] font-semibold text-foreground! hover:bg-white/90! disabled:bg-white/20! disabled:text-[#f5f5f7]! disabled:opacity-100">{verb(s)}{!still && <Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} />}</Button>}
      {mouse && <p className="mt-3 text-center text-xs text-muted-foreground">{key < 0 ? "Press 1 to 8 to give it a key" : `Key ${key + 1}. Press another number to change it`}</p>}
    </Panel>
  );
};
const usual = pages.flatMap(({ slots }) => slots);
const Things = ({ inside, take }: { inside: Inside; take: (s: Slot) => void }) => {
  const quick = useView("quick"), mouse = useView("device") === "mouse", [at, look] = useState<Slot>(() => usual.find((s) => lit(s) && s.id !== "hands") ?? usual[0]);
  useView("hand");
  useSyncExternalStore(world.on, world.get);
  useEffect(() => { wheel.over(at.id); return () => wheel.over(null); }, [at]);
  return (
    <Page inside={inside} aside={<Detail s={at} take={take} />}>
      {pages.map(({ says, slots }) => (
        <section key={says} aria-label={says} className="mb-7">
          <h3 className="mb-2.5 text-sm font-semibold text-muted-foreground">{says}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2.5">{slots.map((s) => <Tile key={s.id} s={s} at={s === at} number={mouse ? quick.indexOf(s.id) : -1} look={look} take={take} />)}</div>
        </section>
      ))}
    </Page>
  );
};
const SIGNS: Record<string, string> = { now: "clock.fill", month: "calendar", hour: "moon.fill", transit: "tram.fill", cars: "car.fill", bikes: "bicycle", people: "figure.walk", camera: "eye.fill", game: "gamecontroller.fill", mounties: "shield.fill", vibration: "iphone.radiowaves.left.and.right", size: "textformat.size", contrast: "circle.lefthalf.filled", colours: "eyedropper.halffull" };
/** Beside the settings: what the row he is on does. */
const AboutRow = () => {
  const { says, line, last } = aboutRow(useView("row")), scene = sceneOf(last);
  return says ? <Panel title={says} line={line} art={scene ? <img src={scene} alt="" draggable={false} className="aspect-4/3 w-full rounded-xl object-cover" /> : <Sf name={SIGNS[last] ?? "gamecontroller.fill"} className="my-3 size-16" />} /> : null;
};
const Words = () => {
  const words = useSyncExternalStore(said.on, said.get), now = Date.now();
  if (!words.length) return <p className="grid h-full place-items-center text-muted-foreground">Nothing yet. What the city tells you is kept here.</p>;
  return <>{words.map((w) => <div key={`${w.title}${w.line}`} className="flex items-baseline gap-4 border-b border-border py-3 last:border-0"><p className="min-w-0 flex-1 text-[.9375rem] leading-5.5 text-pretty">{w.line ? <><b className="block font-semibold">{w.title}</b><span className="text-sm leading-4.5">{w.line}</span></> : w.title}</p><time className="shrink-0 text-xs text-muted-foreground tabular-nums">{since(w.at, now)}</time></div>)}</>;
};
const useWon = () => useSyncExternalStore(honours.on, honours.get).won;
const Feats = () => {
  const won = useWon(), got = feats.filter((f) => f.id in won).sort((a, b) => won[b.id] - won[a.id]), left = feats.filter((f) => !(f.id in won));
  return (
    <>
      <ul className="grid gap-2.5 md:grid-cols-2">{got.map((f) => <li key={f.id} className="flex gap-3 rounded-xl bg-muted p-3.5"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f1591d] text-white"><Sf name="trophy.fill" /></span><div><p className="text-[.9375rem] leading-5 font-semibold text-balance">{f.title}</p><p className="mt-1 text-sm leading-4.5 text-pretty">{f.line}</p><p className="mt-1.5 text-xs text-muted-foreground">Reward: {f.reward}</p></div></li>)}</ul>
      <ul aria-label="Not yet" className="mt-2.5 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">{left.map((f) => <li key={f.id} className="flex justify-between rounded-lg border border-border px-3.5 py-2 text-sm text-muted-foreground"><span className="font-semibold">???</span>{f.rare[0].toUpperCase() + f.rare.slice(1)}</li>)}</ul>
    </>
  );
};
const Skills = () => {
  useSyncExternalStore(skills.on, skills.get);
  return (
    <ul className="grid gap-2.5 md:grid-cols-2">{skills.all.map((s) => { const { at, share } = skills.level(s.id); return (
      <li key={s.id} className="flex gap-3 rounded-xl bg-muted p-3.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", at ? "bg-primary text-primary-foreground" : "bg-foreground/8 text-muted-foreground")}><Sf name={s.symbol} className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-3 text-[.9375rem] leading-5 font-semibold">{s.says}<span className="text-sm font-normal text-muted-foreground tabular-nums">{at === skills.most ? "Mastered" : at ? `Level ${at}` : "Not yet"}</span></p>
          <Progress value={Math.round(share * 100)} aria-label={`${s.says}, to the next level`} className="mt-2" />
          <p className="mt-2 text-sm leading-4.5 text-pretty">{at ? given(s, at) : s.how}</p>
          {at > 0 && <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{s.how}</p>}
        </div>
      </li>); })}</ul>
  );
};
const Helps = () => {
  const device = useView("device"), family = useView("family"), touchpad = useView("touchpad"), spec = useMemo(() => makeSpec(device === "touch", family, touchpad)("sheet"), [device, family, touchpad]);
  return (
    <>
      <Renderer spec={spec} registry={registry} />
      <p className="mt-5 text-xs leading-4 text-balance text-muted-foreground">Heights: NRCan. Air photo and street trees: City of Ottawa. Map: © OpenStreetMap, © OpenMapTiles, OpenFreeMap, Overture. Street photos: Mapillary, CC BY-SA. Planes: adsb.lol, ODbL. <a href="/credits.txt" target="_blank" rel="noreferrer" className="underline underline-offset-2">All credits and licences</a></p>
    </>
  );
};
/** D-pad and left stick choose, the right stick scrolls, L1 and R1 turn the page. */
const useThumbs = (tab: Tab, inside: Inside, turn: (by: number) => void): void => {
  const held = useRef(rest);
  useEffect(() => {
    input.on("nexttab", () => turn(1));
    input.on("lasttab", () => turn(-1));
    if (!STEERED.includes(tab)) input.on("pick", () => { if (tab === "things" && inside.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); });
    const all = inside.current;
    if (!all) return;
    all.scrollTop = 0;
    if (!byKeys() || STEERED.includes(tab)) return;
    if (tab === "things") rove(all, [0, 0]); else all.focus({ preventScroll: true });
  }, [tab, turn, inside]);
  useFrame((dt) => {
    const all = inside.current;
    if (!all) return;
    const leaf = input.stick("leaf")[1];
    if (leaf) all.scrollTop -= leaf * SPEED * dt;
    if (STEERED.includes(tab)) return;
    const [next, way] = push(held.current, input.stick("adjust"), dt);
    held.current = next;
    if (way && !(tab === "things" && rove(all, way))) all.scrollBy({ top: -way[1] * 160, behavior: "smooth" });
  });
};
const Foot = ({ tab, deeds }: { tab: Tab; deeds: Deeds }) => {
  const own = (action: string, says: string, symbol: string, run: () => void) => <Button variant="ghost" onClick={run} className="h-9 gap-2 rounded-full px-3 text-sm font-normal"><Sf name={symbol} className="size-4.5" />{says}<Hint action={action} /></Button>;
  const tip = (says: string, keys: readonly string[], buttons: readonly PadKey[]) => <li className="flex items-center gap-2"><Cap keys={keys} buttons={buttons} />{says}</li>;
  return (
    <footer className="flex h-16 shrink-0 items-center justify-between gap-6 border-t border-border">
      <div className="-ml-3 flex">{own("guide", "Show me around", "figure.walk", deeds.lesson.start)}{own("tell", "Ask for a change", "square.and.pencil", deeds.tell)}{own("link", "Copy a link", "location.fill", deeds.link)}</div>
      <ul className="flex gap-5 text-sm text-muted-foreground touch:hidden max-lg:hidden">
        {STEERED.includes(tab) ? <>{tip("Choose", ["ArrowUp", "ArrowDown"], ["Gamepad_DPad_Up", "Gamepad_DPad_Down"])}{tip("Change", ["ArrowLeft", "ArrowRight"], ["Gamepad_DPad_Left", "Gamepad_DPad_Right"])}{tip("On or off", ["Enter"], ["Gamepad_FaceButton_Bottom"])}</>
          : tab === "things" ? tip("Choose", ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"], ["Gamepad_Left2D"]) : tip("Scroll", ["ArrowUp", "ArrowDown"], ["Gamepad_Right2D"])}
        {tip("Close", ["Escape"], ["Gamepad_FaceButton_Right"])}
      </ul>
    </footer>
  );
};
const Inside = ({ tab, inside, deeds }: { tab: Tab; inside: Inside; deeds: Deeds }) => {
  const won = useWon(), go = useCallback((by: number) => deeds.sheet(TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length]), [tab, deeds]);
  useThumbs(tab, inside, go);
  const take = (s: Slot): void => { if (barred(s)) return; deeds.sheet("none"); wheel.choose(s); };
  return (
    <Tabs value={tab} onValueChange={(v) => deeds.sheet(v as Tab)} className="mx-auto h-full w-full max-w-[84rem] gap-0 px-9 max-sm:px-4">
      <header className="flex shrink-0 items-center gap-3 pt-6 pb-3">
        <DialogTitle className="sr-only">{NAMES[tab].says}</DialogTitle>
        <Hint action="lasttab" />
        <TabsList variant="line" className="h-10! gap-1 p-0">
          {TABS.map((one) => <TabsTrigger key={one} value={one} aria-label={NAMES[one].says} className="h-10! flex-none gap-2 rounded-full px-4 text-[.9375rem] font-semibold after:hidden data-active:bg-white! data-active:text-[#1d1d1f]! max-wide:px-3"><Sf name={NAMES[one].symbol} className={cn("size-4.5", one !== tab && "wide:hidden")} /><span className={cn(one !== tab && "max-wide:hidden", "max-sm:hidden")}>{NAMES[one].says}</span></TabsTrigger>)}
        </TabsList>
        <Hint action="nexttab" />
        <span className="flex-1" />
        <Button variant="ghost" aria-label="Close" onClick={() => deeds.sheet("none")} className="size-10 rounded-full bg-muted"><Sf name="xmark" className="size-5" /></Button>
      </header>
      <TabsContent value={tab} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {tab === "things" && <Things inside={inside} take={take} />}
        {tab === "skills" && <Page inside={inside}><Skills /></Page>}
        {tab === "words" && <Page inside={inside}><div className="mx-auto max-w-176"><Words /></div></Page>}
        {tab === "feats" && <Page inside={inside}><p className="mb-3 text-sm font-semibold text-muted-foreground tabular-nums">{Object.keys(won).length} of {feats.length}</p><Feats /></Page>}
        {tab === "city" && <Page inside={inside} aside={<AboutRow />}><WorldRows wide /></Page>}
        {tab === "ease" && <Page inside={inside} aside={<AboutRow />}><EaseRows /></Page>}
        {tab === "help" && <Page inside={inside}><Helps /></Page>}
      </TabsContent>
      <Foot tab={tab} deeds={deeds} />
    </Tabs>
  );
};
/** The one menu: what he has, what he was told, and everything that can be set. */
export const Menu = ({ deeds }: { deeds: Deeds }) => {
  const sheet = useView("sheet"), popup = useRef<HTMLDivElement>(null), inside = useRef<HTMLDivElement>(null), tab = TABS.find((one) => one === sheet) ?? null, last = useRef<Tab>("things");
  useEffect(() => { if (tab) last.current = tab; }, [tab]);
  /** Rows and scrolling answer for themselves; this leads the arrows in from anywhere else, and between the tiles. */
  const keys = (e: KeyboardEvent): void => {
    const way = wayOf(e.nativeEvent), all = inside.current, from = e.target as HTMLElement;
    if (!way || !tab || !all || e.defaultPrevented || !e.currentTarget.contains(from) || (from.closest("[role=tablist]") && way[0])) return;
    if (tab === "things") { e.preventDefault(); rove(all, way); return; }
    if (all.contains(from)) return;
    e.preventDefault();
    (all.querySelector<HTMLElement>("[data-here] :is(button, input, [role=switch])") ?? all).focus({ preventScroll: true });
  };
  return (
    <Dialog open={tab !== null} onOpenChange={(open) => { if (!open) deeds.sheet("none"); }} onOpenChangeComplete={(open) => { if (!open) show("row", ""); }}>
      <DialogContent ref={popup} showCloseButton={false} onKeyDown={keys} initialFocus={() => popup.current?.contains(document.activeElement) ? false : popup.current} className="menu inset-0 top-0! left-0! block h-dvh max-w-none! translate-0! rounded-none bg-(--well) p-0 shadow-none backdrop-blur-2xl backdrop-saturate-150 data-ending-style:scale-100 data-starting-style:scale-102">
        <Inside tab={tab ?? last.current} inside={inside} deeds={deeds} />
      </DialogContent>
    </Dialog>
  );
};
