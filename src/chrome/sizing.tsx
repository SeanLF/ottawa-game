import { cn } from "cn";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { input } from "../controls";
import { Act } from "./act";
import { ease } from "./ease.ts";
import { stepped } from "./steps.ts";
import { Card } from "./ui/card";
import { Slider } from "./ui/slider";
import { Faces } from "../you/faces";
import { Maker, roll } from "../you/maker";
import names from "../you/names.json";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { rove, wayOf } from "./rove.ts";
import { Cap, useThumbs } from "./thumbs";
import { Sf } from "./glyphs";
import { logos } from "../controls/family.ts";
import { show, useFrame, useView } from "./view";
import { PUBLIC } from "../ways.ts";
import words from "./welcome.json" with { type: "json" };

const card = "pointer-events-auto gap-0 rounded-2xl shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0";
const LEAST = 0.9, MOST = 1.6, STEP = 0.1;
/** Before the first lesson: how large he wants the text. Its width does not follow the size, so the slider stays under his hand. */
const Question = ({ done }: { done: () => void }) => {
  const size = useSyncExternalStore(ease.on, () => ease.get().size), box = useRef<HTMLDivElement>(null), held = useRef(0);
  const set = (to: number) => ease.set({ size: Math.round(Math.min(MOST, Math.max(LEAST, to)) * 10) / 10 }), on = () => { ease.set({}); done(); };
  useEffect(() => {
    input.on("onward", on);
    box.current?.querySelector("input")?.focus({ preventScroll: true });
  }, []);
  useFrame((dt) => { const [to, wait] = stepped(held.current, input.stick("sizes")[0], dt); held.current = wait; if (to) set(ease.get().size + to * STEP); });
  return (
      <Card ref={box} role="dialog" aria-label="Size of text and buttons" onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); on(); } }} className={cn(card, "w-[30vw] px-[1.6vw] pt-4 pb-3.5 max-wide:w-[46vw] max-sm:w-[92vw] max-sm:px-[5vw]")}>
        <h2 className="text-[1.0625rem] leading-6 font-semibold text-balance">Size of text and buttons</h2>
        <div className="mt-2 flex items-center gap-[0.9vw] max-sm:gap-[3vw]"><span aria-hidden className="text-[12px] font-semibold">A</span><Slider aria-label="Size of text and buttons" min={LEAST} max={MOST} step={STEP} value={[size]} onValueChange={(v) => set(Array.isArray(v) ? v[0] : v)} className="flex-1" /><span aria-hidden className="text-[22px] leading-none font-semibold">A</span></div>
        <p className="mt-2 text-sm text-pretty text-muted-foreground">Contrast and colours are in the menu.</p>
        <Act action="onward" size="lg" onClick={on} className="mt-3 h-10 w-full text-[0.9375rem]">Go on</Act>
      </Card>
  );
};
const KEY = "welcomed", GUARD = 700;
export const welcomed = (): boolean => localStorage.getItem(KEY) !== null;
/** What this place is, once, before anything else. A key he still held from loading does not send it away. */
const Welcome = ({ done }: { done: () => void }) => {
  const since = useRef(performance.now()), on = () => { if (performance.now() - since.current < GUARD) return; localStorage.setItem(KEY, "1"); done(); };
  const other = useSyncExternalStore(ease.on, () => ease.get().tongue) === "en" ? "fr" : "en", swap = () => ease.wear({ tongue: other }), device = useView("device"), family = useView("family");
  /** The first press on a controller only says that it is there, or the card would be gone before he read it. */
  useEffect(() => { input.on("onward", () => { if (input.device() === device) on(); }); });
  useEffect(() => { input.on("tongue", swap); });
  return (
    <Card role="dialog" aria-label={words.title} className={cn(card, "relative w-104 max-w-[92vw] px-6 pt-5.5 pb-5")}>
      <h2 className="text-xl leading-7 font-semibold">{words.title}</h2>
      <Act action="tongue" variant="ghost" size="sm" onClick={swap} className="absolute top-4.5 right-4 gap-1.5 text-sm text-muted-foreground">{other === "fr" ? "Français" : "English"}</Act>
      {words.says.map((says) => <p key={says} className="mt-2.5 text-[0.9375rem] leading-5.5 text-pretty">{says}</p>)}
      {device === "mouse" && <p className="mt-4 text-sm leading-5 text-pretty text-muted-foreground">{words.pad}</p>}
      {device === "pad" && <p role="status" className="mt-4 flex items-center gap-2 text-sm leading-5 text-muted-foreground"><Sf name={logos[family]} className="size-5" />{words.found.replace("{0}", input.pad())}</p>}
      <Act action="onward" size="lg" onClick={on} className="mt-5 h-11 w-full text-base">{words.button}</Act>
      {PUBLIC && <p className="mt-3 text-center text-xs text-muted-foreground">{words.ages}<br />A game by <a href="https://seanfloyd.dev" target="_blank" rel="noopener" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-2 outline-none hover:decoration-current focus-visible:shadow-aim">seanfloyd.dev</a></p>}
    </Card>
  );
};
const stays = (): void => {};
const pill = "h-10 flex-1 rounded-full bg-muted px-5 text-[.9375rem] font-semibold outline-none in-data-[by=keys]:focus:ringing";
/** On his first visit he also says who he is. */
const Who = ({ done, more }: { done: () => void; /** To every detail. */ more: () => void }) => {
  const inside = useRef<HTMLDivElement>(null), since = useRef(performance.now());
  useThumbs({ page: "who", inside, leads: "tiles", turn: stays });
  useEffect(() => { inside.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true }); }, []);
  return (
    <Card ref={inside} role="dialog" aria-label={words.who} onKeyDown={(e) => { const way = wayOf(e.nativeEvent); if (e.key === "Escape") done(); if (way && inside.current) { e.preventDefault(); rove(inside.current, way); } }} className={cn(card, "w-136 max-w-[92vw] px-6 pt-5.5 pb-6")}>
      <h2 className="mb-4 text-xl leading-7 font-semibold">{words.who}</h2>
      <Faces className="grid-cols-4" chosen={() => { if (performance.now() - since.current > GUARD) done(); }} />
      <div className="mt-3 flex gap-2.5"><Button variant="ghost" onClick={() => { roll(); more(); }} className={pill}>{names.says.page.surprise}</Button><Button variant="ghost" onClick={more} className={pill}>{names.says.page.details}</Button></div>
      <p className="mt-5 flex justify-center gap-6 text-[.9375rem] text-muted-foreground thumbs:hidden"><span className="flex items-center gap-2"><Cap keys={["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"]} buttons={["Gamepad_Left2D"]} />Choose</span><span className="flex items-center gap-2"><Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} />Take</span></p>
    </Card>
  );
};
/** Every detail of who he is, on a page as large as the menu. */
const Details = ({ done }: { done: () => void }) => {
  const inside = useRef<HTMLDivElement>(null);
  useThumbs({ page: "details", inside, leads: "tiles", turn: stays });
  return (
    <Dialog open onOpenChange={(open) => { if (!open) done(); }}>
      <DialogContent showCloseButton={false} onKeyDown={(e) => { const way = wayOf(e.nativeEvent); if (way && inside.current && !e.defaultPrevented) { e.preventDefault(); rove(inside.current, way); } }} className="menu inset-0 top-0! left-0! flex h-dvh max-w-none! translate-0! flex-col rounded-none bg-(--well) px-9 py-4 shadow-none backdrop-blur-2xl backdrop-saturate-150 max-sm:px-4">
        <div className="mx-auto flex min-h-0 w-full max-w-[84rem] flex-1 flex-col">
          <Maker inside={inside} head={<div className="mb-5 flex flex-wrap items-center gap-2.5"><DialogTitle className="mr-auto text-xl leading-7 font-bold tracking-tight">{words.who}</DialogTitle><Button variant="ghost" onClick={roll} className={cn(pill, "flex-none")}>{names.says.page.surprise}</Button><Button onClick={done} className="h-10 rounded-full px-6 text-[.9375rem] font-semibold in-data-[by=keys]:focus:ringing">Go on</Button></div>} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
const Pages = () => {
  const [at, go] = useState<"welcome" | "who" | "details" | "size">(() => (welcomed() ? "size" : "welcome")), layer = at === "who" || at === "details" ? "who" : "sizing";
  useEffect(() => { input.layer(layer, true); return () => input.layer(layer, false); }, [layer]);
  const done = () => show("sizing", false), known = () => { if (ease.chosen()) done(); else go("size"); };
  return at === "size" ? <Question done={done} /> : at === "who" ? <Who done={known} more={() => go("details")} /> : at === "details" ? <Details done={known} /> : <Welcome done={() => go("who")} />;
};
export const Sizing = () => (useView("sizing") ? <Pages /> : null);
