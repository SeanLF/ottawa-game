import { cn } from "cn";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { input } from "../controls";
import { Act, Mark } from "./act";
import { ease } from "./ease.ts";
import { Card } from "./ui/card";
import { Switch } from "./ui/switch";
import { PadGlyph, Sf } from "./glyphs";
import { logos } from "../controls/family.ts";
import { show, useView } from "./view";
import { PUBLIC } from "../ways.ts";
import { world } from "../world";
import words from "./welcome.json" with { type: "json" };

const card = "pointer-events-auto gap-0 rounded-2xl shadow-lift ring-0 transition-[opacity,translate] duration-300 ease-sheet starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0";
const KEY = "welcomed", GUARD = 700;
/** What this is, once, on one card. The hints of guide.json teach the rest while he plays. A key he still held from loading does not send it away. */
const Welcome = ({ done }: { done: () => void }) => {
  const since = useRef(performance.now()), on = () => { if (performance.now() - since.current < GUARD) return; localStorage.setItem(KEY, "1"); done(); };
  const other = useSyncExternalStore(ease.on, () => ease.get().tongue) === "en" ? "fr" : "en", swap = () => ease.wear({ tongue: other }), device = useView("device"), family = useView("family");
  /** The first press on a controller only says that it is there, or the card would be gone before he read it. */
  useEffect(() => { input.on("onward", () => { if (input.device() === device) on(); }); });
  const crime = useSyncExternalStore(world.on, () => world.get().crime), turns = () => world.set({ crime: !world.get().crime });
  useEffect(() => { input.on("tongue", swap); input.on("crime", turns); });
  useEffect(() => { input.layer("sizing", true); return () => input.layer("sizing", false); }, []);
  return (
    <Card role="dialog" aria-label={words.title} className={cn(card, "relative w-104 max-w-[92vw] px-6 pt-5.5 pb-5")}>
      <h2 className="text-xl leading-7 font-semibold">{words.title}</h2>
      <Act action="tongue" variant="ghost" size="sm" onClick={swap} className="absolute top-4.5 right-4 gap-1.5 text-sm text-muted-foreground">{other === "fr" ? "Français" : "English"}</Act>
      {words.says.map((says) => <p key={says} className="mt-2.5 text-[0.9375rem] leading-5.5 text-pretty">{says}</p>)}
      <p className="mt-3 flex items-center gap-2 text-sm leading-5 text-muted-foreground">{device === "pad" ? <PadGlyph k="Gamepad_Special_Right" className="size-5" /> : <Sf name="line.3.horizontal" className="size-5" />}{words.menu}</p>
      <p role="status" className="mt-2 flex items-center gap-2 text-sm leading-5 text-muted-foreground"><Sf name={device === "pad" ? logos[family] : "gamecontroller.fill"} className="size-5" />{device === "pad" ? words.found.replace("{0}", input.pad()) : words.pad}</p>
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-muted px-3.5 py-2.5"><Mark action="crime" /><span className="flex-1"><b className="block text-[0.9375rem] font-semibold">{words.crime}</b><span className="text-sm text-muted-foreground">{words.adds}</span></span><Switch checked={crime} onCheckedChange={turns} /></label>
      <Act action="onward" size="lg" onClick={on} className="mt-5 h-11 w-full text-base">{words.button}</Act>
      {PUBLIC && <p className="mt-3 text-center text-xs text-muted-foreground">{words.ages}<br />A game by <a href="https://seanfloyd.dev" target="_blank" rel="noopener" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-2 outline-none hover:decoration-current focus-visible:shadow-aim">seanfloyd.dev</a></p>}
    </Card>
  );
};
export const Sizing = () => (useView("sizing") ? <Welcome done={() => show("sizing", false)} /> : null);
