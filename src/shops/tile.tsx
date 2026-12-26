import { cn } from "cn";
import { type ReactNode, useSyncExternalStore } from "react";
import { Sf } from "../chrome/glyphs";
import { Panel } from "../chrome/page";
import { Cap } from "../chrome/thumbs";
import { Button } from "../chrome/ui/button";
import { Kbd } from "../chrome/ui/kbd";
import { past } from "../past";
import { purse } from "../purse";
import { money } from "../purse/rules.ts";
import { undress } from "../you/who";
import { kit } from "./kit.ts";
import { many, owned, type Ware } from "./rules.ts";

export const usePurse = () => useSyncExternalStore(purse.on, purse.get);
/** What he has, or owes. It stands in the menu and in a shop, not on the screen. */
export const Balance = () => { const has = usePurse().money; return <p aria-live="polite" className={cn("text-[.9375rem] font-semibold tabular-nums", has < 0 && "text-destructive")}>{has < 0 ? `You owe ${money(-has, past())}` : money(has, past())}</p>; };
/** Its symbol, on its own colour when it has one, so that three coats do not look the same. */
const Art = ({ w, className, symbol }: { w: Ware; className: string; symbol: string }) => { const tone = w.gives.wears?.coat ?? w.gives.ride?.paint; return <span className={cn("grid place-items-center", tone ? "text-white" : "bg-foreground/8", className)} style={{ background: tone }}><Sf name={w.symbol} className={symbol} /></span>; };
export const WareTile = ({ w, at, on, muted, count = 0, tag, look, take }: { w: Ware; at: boolean; /** It is his, or he has it on. */ on?: boolean; muted?: boolean; count?: number; tag?: string; look: (w: Ware) => void; take: (w: Ware) => void }) => (
  <button type="button" data-tile aria-current={at || undefined} aria-disabled={muted || undefined} aria-label={[w.says, tag, count > 1 && `you have ${count}`, on && "yours"].filter(Boolean).join(", ")} onClick={() => take(w)} onPointerEnter={() => look(w)} onFocus={() => look(w)}
    className={cn("relative flex flex-col items-center rounded-2xl bg-muted px-2 pt-3 pb-2.5 text-center text-foreground outline-none transition-[scale] duration-120 ease-sheet active:scale-97 motion-reduce:transition-none", at && "bg-pressed", muted && "bg-transparent ring-1 ring-border ring-inset", "in-data-[by=keys]:focus:z-1 in-data-[by=keys]:focus:bg-pressed in-data-[by=keys]:focus:ringing")}>
    <span className="grid aspect-square w-full max-w-26 place-items-center"><Art w={w} className={cn("size-18 rounded-2xl", muted && "opacity-45")} symbol="size-10" /></span>
    <span className={cn("mt-1.5 grid h-9 place-items-center text-sm leading-4 font-semibold text-balance", muted && "text-muted-foreground")}>{w.says}</span>
    {tag && <span className="mt-0.5 text-sm leading-4.5 text-muted-foreground tabular-nums">{tag}</span>}
    {on && <span className="absolute top-2 left-2 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white"><Sf name="checkmark" className="size-3.5" /></span>}
    {count > 1 && <Kbd className="absolute top-2 right-2 h-5.5 min-w-5.5 rounded-md">{count}</Kbd>}
  </button>
);
export const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5">{children}</div>;
/** Beside the tiles: what it does, and the one thing he can do with it here. */
export const About = ({ w, says, act, why }: { w: Ware; says?: string; act?: () => void; /** Why not, in one sentence. */ why?: string | null }) => (
  <Panel title={w.says} line={w.about} art={<div className="grid min-h-24 w-full shrink basis-56 place-items-center bg-[radial-gradient(closest-side,#ffffff26,#fff0)]"><Art w={w} className="size-36 rounded-3xl" symbol="size-20" /></div>}>
    {why ? <p className="mt-6 text-[.9375rem] leading-5 font-medium">{why}</p> : says && act && <Button size="lg" onClick={act} className="lit mt-6 h-11 w-full shrink-0 gap-2.5 rounded-full bg-background! text-[.9375rem] font-semibold text-foreground! hover:bg-white/90!">{says}<Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} /></Button>}
  </Panel>
);
/** Puts bought clothes on and off; everything else helps by itself. */
export const change = (w: Ware): void => { if (!w.gives.wears) return; kit.dress(kit.wears(w) ? null : w); undress(); };
/** What he bought, for the inventory. */
export const Bag = ({ at, look }: { at: Ware | null; look: (w: Ware) => void }) => {
  const { goods } = usePurse(), mine = owned(goods);
  useSyncExternalStore(kit.on, kit.worn);
  if (!mine.length) return null;
  return (
    <section aria-label="From the shops" className="mb-7">
      <h3 className="mb-2.5 text-sm font-semibold text-muted-foreground">From the shops</h3>
      <Tiles>{mine.map((w) => <WareTile key={w.id} w={w} at={w === at} on={kit.wears(w)} count={many(goods, w)} look={look} take={change} />)}</Tiles>
    </section>
  );
};
export const Mine = ({ w }: { w: Ware }) => {
  useSyncExternalStore(kit.on, kit.worn);
  return <About w={w} {...(w.gives.wears && { says: kit.wears(w) ? "Take off" : "Put on", act: () => change(w) })} />;
};
