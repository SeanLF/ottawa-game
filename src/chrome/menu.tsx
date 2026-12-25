import { Renderer } from "@json-render/react";
import { cn } from "cn";
import { type RefObject, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { input, layered } from "../controls";
import { keyOn } from "../controls/family.ts";
import { feats, honours } from "../feats";
import { skills } from "../skills";
import { given } from "../skills/rules.ts";
import { barred, lit, wheel } from "../wheel";
import { pictureOf } from "../wheel/pictures.ts";
import { pages, type Slot } from "../wheel/slots.ts";
import { world } from "../world";
import { cap, PadGlyph, Sf } from "./glyphs";
import type { Deeds } from "./overlay";
import { registry } from "./parts";
import { rove } from "./rove.ts";
import { said, since } from "./said.ts";
import { EaseRows, WorldRows } from "./settings";
import { makeSpec } from "./spec";
import { push, rest, type Way } from "./split.ts";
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
/** The key or the button of the menu itself; what stands under it keeps its own. */
const Hint = ({ action, className }: { action: string; className?: string }) => {
  const device = useView("device"), family = useView("family"), c = inMenu.find((one) => one.action === action), k = keyOn(family, c?.gamepad), key = c?.keyboard[0];
  if (device === "pad") return k ? <PadGlyph k={k} className={cn("size-5.5", className)} /> : null;
  return device === "mouse" && key ? <Kbd className={className}>{cap(key)}</Kbd> : null;
};

const Tile = ({ s, number, take }: { s: Slot; number: number; take: (s: Slot) => void }) => {
  const wants = barred(s), on = lit(s), picture = pictureOf(s.id), over = (id: string | null) => () => wheel.over(id);
  return (
    <button type="button" aria-current={on || undefined} aria-disabled={wants !== null || undefined} onClick={() => take(s)} onPointerEnter={over(s.id)} onPointerLeave={over(null)} onFocus={over(s.id)} onBlur={over(null)}
      className="group/tile relative flex flex-col items-center gap-1 rounded-xl bg-muted px-2 pt-2.5 pb-2 text-center outline-none transition-[scale,background-color] duration-120 ease-sheet hover:bg-hover active:scale-97 aria-[current]:bg-ring/14 aria-[current]:ring-2 aria-[current]:ring-ring focus-visible:shadow-aim in-data-[by=keys]:focus:scale-104 in-data-[by=keys]:focus:shadow-aim motion-reduce:transition-none">
      <span className={cn("grid size-18 place-items-center", wants && "opacity-35 grayscale")}>{picture ? <img src={picture} alt="" draggable={false} className="size-full object-contain drop-shadow-[0_2px_3px_rgb(0_0_0/0.28)]" /> : <Sf name={s.symbol} className="size-9 text-foreground/85" />}</span>
      <span className="text-sm leading-4 font-semibold">{s.says}</span>
      <span className="h-4 text-xs text-muted-foreground">{wants ? `Needs ${wants.toLowerCase()}` : on ? "In use" : ""}</span>
      {number >= 0 && <Kbd className="absolute top-1.5 right-1.5">{number + 1}</Kbd>}
    </button>
  );
};
const Things = ({ take }: { take: (s: Slot) => void }) => {
  const quick = useView("quick"), mouse = useView("device") === "mouse";
  useView("hand");
  useSyncExternalStore(world.on, world.get);
  useEffect(() => () => wheel.over(null), []);
  return (
    <>
      {pages.map(({ says, slots }) => (
        <section key={says} aria-label={says} className="mb-5">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{says}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2.5">{slots.map((s) => <Tile key={s.id} s={s} number={mouse ? quick.indexOf(s.id) : -1} take={take} />)}</div>
        </section>
      ))}
      {mouse && <p className="text-xs text-muted-foreground">Point at something and press 1 to 8, and that key takes it out from then on.</p>}
    </>
  );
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
const useThumbs = (tab: Tab, inside: RefObject<HTMLDivElement | null>, turn: (by: number) => void): void => {
  const held = useRef(rest);
  useEffect(() => {
    input.on("nexttab", () => turn(1));
    input.on("lasttab", () => turn(-1));
    if (!STEERED.includes(tab)) input.on("pick", () => { if (tab === "things" && inside.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); });
    if (inside.current) inside.current.scrollTop = 0;
    if (input.device() === "pad" && inside.current && tab === "things") rove(inside.current, [0, 0]);
  }, [tab, turn, inside]);
  useFrame((dt) => {
    const all = inside.current;
    if (!all) return;
    all.scrollTop -= input.stick("leaf")[1] * SPEED * dt;
    if (STEERED.includes(tab)) return;
    const [next, way] = push(held.current, input.stick("adjust"), dt);
    held.current = next;
    if (way && !(tab === "things" && rove(all, way))) all.scrollBy({ top: -way[1] * 160, behavior: "smooth" });
  });
};
const ARROWS: Record<string, Way> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const Inside = ({ tab, deeds }: { tab: Tab; deeds: Deeds }) => {
  const inside = useRef<HTMLDivElement>(null), won = useWon(), go = useMemo(() => (by: number) => deeds.sheet(TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length]), [tab, deeds]);
  useThumbs(tab, inside, go);
  const onward = (action: string, says: string, symbol: string, run: () => void) => <Button variant="ghost" onClick={run} className="h-9 justify-start gap-2.5 px-3 font-normal max-md:hidden"><Sf name={symbol} className="size-4.5" /><span className="flex-1 text-left">{says}</span><Hint action={action} /></Button>;
  return (
    <Tabs orientation="vertical" value={tab} onValueChange={(v) => deeds.sheet(v as Tab)} className="h-full gap-0 max-md:flex-col">
      <div className="flex w-58 shrink-0 flex-col gap-1 bg-muted p-3 max-md:w-full max-md:flex-row max-md:items-center max-md:pr-12">
        <span className="flex h-7 items-center justify-between px-3 text-xs text-muted-foreground max-md:hidden"><span>Menu</span><span className="flex gap-1"><Hint action="lasttab" /><Hint action="nexttab" /></span></span>
        <TabsList variant="line" className="h-fit! w-full flex-col gap-1 p-0 max-md:flex-row!">
          {TABS.map((one) => <TabsTrigger key={one} value={one} aria-label={NAMES[one].says} className="h-10! w-full flex-none justify-start gap-2.5 px-3 text-[.9375rem] after:hidden data-active:bg-raised! data-active:shadow-lift! max-md:flex-1 max-md:justify-center"><Sf name={NAMES[one].symbol} className="size-5" /><span className="max-md:hidden">{NAMES[one].says}</span></TabsTrigger>)}
        </TabsList>
        <span className="flex-1 max-md:hidden" />
        {onward("guide", "Show me around", "figure.walk", deeds.lesson.start)}
        {onward("tell", "Ask for a change", "square.and.pencil", deeds.tell)}
        {onward("link", "Copy a link", "location.fill", deeds.link)}
      </div>
      <TabsContent value={tab} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-baseline gap-2.5 px-6 pt-4.5 pb-3"><DialogTitle className="text-xl font-semibold">{NAMES[tab].says}</DialogTitle>{tab === "feats" && <span className="text-muted-foreground tabular-nums">{Object.keys(won).length} of {feats.length}</span>}</div>
        <div ref={inside} onKeyDown={(e) => { const way = ARROWS[e.key]; if (way && !STEERED.includes(tab) && e.target instanceof HTMLElement && !e.target.closest("[role=tablist]") && rove(e.currentTarget, way)) e.preventDefault(); }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-1 pb-6">
          {tab === "things" && <Things take={(s) => { deeds.sheet("none"); wheel.choose(s); }} />}
          {tab === "skills" && <Skills />}
          {tab === "words" && <Words />}
          {tab === "feats" && <Feats />}
          {tab === "city" && <div className="max-w-120"><WorldRows /></div>}
          {tab === "ease" && <div className="max-w-120"><EaseRows /></div>}
          {tab === "help" && <Helps />}
        </div>
      </TabsContent>
    </Tabs>
  );
};
/** The one menu: what he has, what he was told, and everything that can be set. */
export const Menu = ({ deeds }: { deeds: Deeds }) => {
  const sheet = useView("sheet"), popup = useRef<HTMLDivElement>(null), tab = TABS.find((one) => one === sheet) ?? null, last = useRef<Tab>("things");
  useEffect(() => { if (tab) last.current = tab; }, [tab]);
  return (
    <Dialog open={tab !== null} onOpenChange={(open) => { if (!open) deeds.sheet("none"); }} onOpenChangeComplete={(open) => { if (!open) show("row", ""); }}>
      <DialogContent ref={popup} initialFocus={() => popup.current?.contains(document.activeElement) ? false : popup.current} className="block h-[min(46rem,calc(100dvh-1.75rem))] max-w-[calc(100%-1.75rem)] overflow-hidden rounded-2xl p-0 sm:max-w-[min(70rem,calc(100%-1.75rem))]">
        <Inside tab={tab ?? last.current} deeds={deeds} />
      </DialogContent>
    </Dialog>
  );
};
