import intro from "./intro.json" with { type: "json" };
import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { saves } from "../saves";
import { AUTO, MOST, type Save } from "../saves/rules.ts";
import { Faces } from "../you/faces";
import { Maker, roll } from "../you/maker";
import names from "../you/names.json";
import type { Inside } from "./page";
import { Sf } from "./glyphs";
import { since } from "./said.ts";
import { Hint } from "./thumbs";
import { Button } from "./ui/button";
import { see, show, useView } from "./view";
import { crowd } from "../shell/here.ts";
import { copyCurrent, Stored, Transfer } from "./transfer";
import { newer } from "../shell/newer.ts";

const FOCUS = "outline-none in-data-[by=keys]:focus:ringing", SAID = 2500, URL_IN = /(https?:\/\/[^\s,)]+[^\s,).])/;
/** The page he comes back from, so that he stands on its row again. */
let from = "";
const useSaves = () => useSyncExternalStore(saves.on, saves.get);
const Back = ({ says }: { says: string }) => (
  <div className="mb-5 flex items-center gap-3">
    <Button variant="ghost" onClick={() => show("page", "")} className={cn("-ml-3 h-9 gap-2 rounded-full px-3 text-xl font-bold tracking-tight in-data-[by=keys]:focus:bg-pressed! in-data-[by=keys]:focus:text-foreground!", FOCUS)}><Sf name="chevron.right" className="size-4 rotate-180" />{says}</Button>
    <Hint action="close" />
  </div>
);
/** One saved game. Choosing it asks what to do with it, on the picture itself. */
const Card = ({ s, first, open, turn }: { s: Save; first: boolean; open: boolean; turn: (id: string) => void }) => (
  <li className="overflow-hidden rounded-2xl bg-muted">
    <div className="relative aspect-video">
      {s.picture && <img src={s.picture} alt="" draggable={false} className={cn("size-full object-cover transition-[filter] duration-150", open && "brightness-45")} />}
      {open
        ? <div className="absolute inset-0 flex items-center justify-center gap-2.5"><Button autoFocus onClick={() => saves.load(s)} className={cn("h-10 rounded-full bg-white px-5 text-[.9375rem] font-semibold text-black hover:bg-white/90", FOCUS)}>Load</Button><Button variant="ghost" onClick={() => { turn(""); saves.drop(s.id); }} className={cn("h-10 rounded-full bg-white/20 px-5 text-[.9375rem] font-semibold text-white hover:bg-white/30 hover:text-white", FOCUS)}>Delete</Button></div>
        : <button type="button" aria-current={first || undefined} aria-label={`${s.place}, ${since(s.at, Date.now())}`} onClick={() => turn(s.id)} className={cn("absolute inset-0 rounded-2xl", FOCUS)} />}
    </div>
    <div className="flex items-baseline justify-between gap-3 px-4 py-3"><p className="min-w-0"><b className="block truncate text-[.9375rem] leading-5 font-semibold">{s.place}</b><span className="text-sm text-muted-foreground">{s.id === AUTO ? `Saved automatically, ${since(s.at, Date.now())}` : since(s.at, Date.now())}</span></p><span className="text-sm font-medium tabular-nums">{s.money}</span></div>
  </li>
);
const Loads = () => {
  const all = useSaves(), [at, turn] = useState("");
  return <>
    <Back says="Load" />
    {all.length > 0 && <p className="-mt-2 mb-5 text-[.9375rem] text-muted-foreground">Choose a game to load or delete it.</p>}
    {all.length ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-4">{all.map((s, k) => <Card key={s.id} s={s} first={!k} open={s.id === at} turn={turn} />)}</ul> : <p className="text-[.9375rem] text-muted-foreground">Nothing saved yet.</p>}
  </>;
};
const linked = (text: string): ReactNode[] => text.split(URL_IN).map((part, k) => (k % 2 ? <a key={part} href={part} target="_blank" rel="noreferrer" tabIndex={-1} className="underline decoration-foreground/30 underline-offset-2 hover:decoration-current">{new URL(part).hostname.replace(/^www\./, "")}</a> : part));
/** Whoever made something that is in here, with the licence. The text is the file that lies beside the page. */
const Credits = () => {
  const [text, read] = useState("");
  useEffect(() => { void fetch("/credits.txt").then((r) => r.text()).then(read); }, []);
  return <>
    <Back says="Credits" />
    <div className="max-w-2xl">{text.trim().split(/\n\n+/).filter(Boolean).map((part) => { const [title, ...lines] = part.split("\n"); return (
      <section key={title} className="mb-8"><h3 className="mb-1.5 text-[.9375rem] font-semibold">{title}</h3>{lines.map((l) => <p key={l} className="mb-1 text-sm leading-5 text-pretty wrap-anywhere text-muted-foreground">{linked(l)}</p>)}</section>); })}</div>
  </>;
};
/** For whoever never reads a README. */
const About = () => <>
  <Back says="About" />
  <div className="max-w-2xl">{intro.map(({ title, says }) => <section key={title} className="mb-7"><h3 className="mb-1.5 text-lg font-semibold">{title}</h3>{says.map((l) => <p key={l} className="mb-1 text-base leading-6 text-pretty text-muted-foreground">{linked(l)}</p>)}</section>)}</div>
</>;
interface Row { id: string; says: string; symbol: string; line: string; off?: boolean; run: () => void }
/** What can be done with the game itself, in the city and on the first page. */
export const useRows = (go: () => void, inside: boolean): Row[] => {
  const { waits, asked } = useSyncExternalStore(newer.on, newer.get), all = useSaves(), [saved, tell] = useState(false), [copied, tellCopy] = useState(""), timer = useRef(0), full = saves.full(), many = all.length;
  useEffect(() => () => clearTimeout(timer.current), []);
  const save = (): void => { if (!saves.save()) return; tell(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => tell(false), SAID); };
  return [
    { id: "on", says: "Continue", symbol: "play.fill", line: "", run: go },
    ...(inside && waits ? [{ id: "renew", says: asked ? "Loading" : "Update the game", symbol: "arrow.counterclockwise", line: "A new version is ready. Your game goes on where you are.", off: asked, run: newer.ask }] : []),
    ...(inside ? [{ id: "save", says: saved ? "Saved" : "Save", symbol: saved ? "checkmark" : "square.and.arrow.down.fill", line: full ? `All ${MOST} places are taken. Delete one under Load.` : "Save your location, money, clothes and skills.", off: full, run: save }] : []),
    { id: "load", says: "Load", symbol: "tray.full.fill", line: many ? `${many} saved` : "Nothing saved yet", off: !many, run: () => { from = "load"; show("page", "load"); } },
    { id: "fresh", says: "New game", symbol: "arrow.counterclockwise", line: "Start at Parliament Hill with no skills. Your current game is saved.", run: saves.fresh },
    { id: "copy", says: "Copy my game", symbol: "arrow.up.to.line", line: copied || "Take your game to another computer.", run: () => { from = "copy"; copyCurrent(tellCopy, () => show("page", "paste")); } },
    { id: "paste", says: "Paste a game", symbol: "arrow.down.to.line", line: "See what comes with it before replacing your game. You can also use a file.", run: () => { from = "paste"; show("page", "paste"); } },
    { id: "stored", says: "Saved in this browser", symbol: "shippingbox.fill", line: "See what is kept and how much room it takes. Delete what you no longer want.", run: () => { from = "stored"; show("page", "stored"); } },
    { id: "about", says: "About", symbol: "questionmark", line: "", run: () => { from = "about"; show("page", "about"); } },
    { id: "credits", says: "Credits", symbol: "text.book.closed.fill", line: "", run: () => { from = "credits"; show("page", "credits"); } },
    ...(inside ? [{ id: "quit", says: "Quit", symbol: "power", line: "Your game is saved.", run: saves.quit }] : []),
  ];
};
export const Rows = ({ rows, className }: { rows: Row[]; className?: string }) => (
  <ul className="grid gap-1.5">{rows.map((r) => (
    <li key={r.id}><button type="button" aria-current={r.id === from || undefined} aria-disabled={r.off || undefined} onClick={() => { if (!r.off) r.run(); }} className={cn("flex min-h-15 w-full items-center gap-4 rounded-2xl px-4 py-2.5 text-left hover:bg-pressed in-data-[by=keys]:focus:bg-pressed", FOCUS, r.off && "opacity-45", className)}>
      <Sf name={r.symbol} className="size-6 shrink-0" />
      <span className="min-w-0"><b className="block text-lg leading-6 font-semibold">{r.says}</b>{r.line && <span className="block text-sm leading-4.5 text-pretty opacity-65">{r.line}</span>}</span>
    </button></li>))}</ul>
);
export const Behind = () => { const page = useView("page"); return page === "paste" ? <><Back says={from === "copy" ? "Copy my game" : "Paste a game"} /><Transfer copying={from === "copy"} /></> : page === "stored" ? <><Back says="Saved in this browser" /><Stored /></> : page === "load" ? <Loads /> : page === "credits" ? <Credits /> : page === "about" ? <About /> : null; };
const Pill = ({ says, run, className }: { says: string; run: () => void; className?: string }) => <Button variant="ghost" onClick={run} className={cn("h-10 rounded-full bg-muted px-5 text-[.9375rem] font-semibold", FOCUS, className)}>{says}</Button>;
/** How many have the game open now. Nothing while nobody knows. */
export const Here = ({ className }: { className?: string }) => { const n = useSyncExternalStore(crowd.on, crowd.get); return n ? <p className={cn("flex items-center gap-2 px-4 text-sm", className)}><span className="size-2 rounded-full bg-[#30a852]" />{n > 1 ? `${n} people playing now` : "Only you right now"}</p> : null; };
/** Who he is, in every detail. */
export const You = ({ inside }: { inside: Inside }) => <Maker inside={inside} head={null} turns first={<div className="mb-7"><Faces className="grid-cols-8 max-sm:grid-cols-4" /><Pill says={names.says.page.surprise} run={roll} className="mt-3" /></div>} />;
/** The first page of the menu. */
export const Game = ({ go }: { go: () => void }) => {
  const page = useView("page"), place = useView("place"), rows = useRows(go, true), [picture, look] = useState("");
  useEffect(() => { look(saves.picture()); return () => { if (!see("page")) from = ""; }; }, []);
  if (page) return <Behind />;
  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <div><Rows rows={rows} /><Here className="mt-4 text-muted-foreground" /></div>
      <div className="min-w-0">
        <figure className="relative aspect-[1.9] overflow-hidden rounded-3xl bg-muted max-lg:hidden">
          {picture && <img src={picture} alt="" draggable={false} className="size-full object-cover" />}
          <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-7 pt-16 pb-6 text-2xl font-bold tracking-tight text-white">{place}</figcaption>
        </figure>
      </div>
    </div>
  );
};
