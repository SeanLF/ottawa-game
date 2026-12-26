import { cn } from "cn";
import { useEffect, useRef, useState } from "react";
import { Sf } from "../chrome/glyphs";
import { toneOf } from "../chrome/hud.ts";
import { type Inside, Page } from "../chrome/page";
import { Cap, useThumbs } from "../chrome/thumbs";
import { Button } from "../chrome/ui/button";
import { DialogTitle } from "../chrome/ui/dialog";
import { useView } from "../chrome/view";
import { past } from "../past";
import { money } from "../purse/rules.ts";
import { world } from "../world";
import { counter, type Shop } from "./counter.ts";
import { credit, type Dish, heals, type Menu, pays } from "./menus.ts";
import { Balance, usePurse } from "./tile";

const ENJOY = 1400, FULL = 100, stays = (): void => {};
/** How he is, and what he ate that waits until he is hurt. */
const Health = () => {
  const [left, of] = useView("game")?.hearts ?? [FULL, FULL], fed = useView("fed");
  return (
    <p role="status" aria-label={`Health: ${left} of ${of}`} className="flex h-10 items-center gap-2 text-[.9375rem] font-semibold tabular-nums">
      <Sf name="heart.fill" className="size-4.5 text-[#ff5a50]" />
      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-foreground/16"><i className="block h-full rounded-full transition-[width,background-color] duration-600 ease-out motion-reduce:transition-none" style={{ width: `${left / of * 100}%`, backgroundColor: toneOf(left, of) }} /></span>
      {fed > 0 && <span className="text-muted-foreground">{`${fed} for later`}</span>}
    </p>
  );
};
interface Served extends Dish { cost: number; gives: number }
const Plate = ({ d, old, way, enjoyed, take }: { d: Served; old: boolean; way: ReturnType<typeof pays>; enjoyed: boolean; take: (d: Served) => void }) => (
  <button type="button" data-tile aria-disabled={!way || undefined} onClick={() => take(d)} className="group/plate flex min-w-0 flex-col text-left outline-none transition-[scale] duration-120 ease-sheet active:scale-98 aria-disabled:active:scale-100 motion-reduce:transition-none">
    <span className="relative block aspect-4/3 w-full overflow-hidden rounded-2xl bg-muted in-data-[by=keys]:group-focus/plate:ringing">
      <img src={`/models/menus/${d.id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} className={cn("size-full object-cover transition-[scale,opacity] duration-300 ease-sheet group-hover/plate:scale-103 motion-reduce:transition-none", !way && "opacity-40 grayscale")} />
      <span aria-live="polite" className={cn("absolute inset-0 grid place-items-center bg-black/50 text-xl font-semibold text-white transition-opacity duration-200", !enjoyed && "opacity-0")}>{enjoyed && <span className="flex items-center gap-2"><Sf name="checkmark" className="size-5" />{d.price === null ? "Cheers" : "Enjoy"}</span>}</span>
    </span>
    <span className={cn("mt-2.5 flex w-full items-baseline justify-between gap-3 text-base leading-5.5 font-semibold", !way && "text-muted-foreground")}><span>{d.says}</span><span className="shrink-0 tabular-nums">{d.cost ? money(d.cost, old) : "Free"}</span></span>
    <span className="mt-0.5 text-sm leading-4.5 text-pretty text-muted-foreground">{d.line}</span>
    {d.gives > 0 && <span role="img" aria-label={`Gives ${d.gives} health`} className="mt-1.5 flex items-center gap-1 text-sm leading-4 font-medium text-muted-foreground tabular-nums"><Sf name="heart.fill" className="size-3.5 text-[#ff5a50]" />{`+${d.gives}`}</span>}
  </button>
);
/** The menu of a place where one eats. One press on a dish and he has it. */
export const Order = ({ shop: { name, pours }, menu, inside }: { shop: Shop; menu: Menu; inside: Inside }) => {
  const { money: cash } = usePurse(), old = past(), { month } = world.get(), [enjoyed, enjoy] = useState<string | null>(null), ends = useRef(0), tab = credit(menu, cash, old);
  useThumbs({ page: menu.id, inside, leads: "tiles", turn: stays });
  useEffect(() => () => clearTimeout(ends.current), []);
  const served = (d: Dish): Served => { const pour = d.price === null ? pours?.() : undefined; return { ...d, ...(pour && { says: pour.says }), cost: pour?.price ?? d.price ?? 0, gives: heals(d, month) }; };
  const take = (d: Served): void => { if (!counter.order(d)) return; clearTimeout(ends.current); enjoy(d.id); ends.current = window.setTimeout(() => enjoy(null), ENJOY); };
  /** The bar pours for money and not on the tab. */
  const way = (d: Served) => (d.price === null ? (cash >= d.cost ? "cash" : null) : pays(d.cost, cash));
  return (
    <div className="mx-auto flex h-full w-full max-w-[84rem] flex-col px-9 max-sm:px-4">
      <header className="flex shrink-0 flex-wrap items-start gap-x-5 gap-y-1 pt-7 pb-2">
        <div className="min-w-0 flex-1 basis-72">
          <DialogTitle className="truncate text-3xl leading-10 font-bold tracking-tight">{name}</DialogTitle>
          <p className="text-[.9375rem] leading-5.5 text-muted-foreground">{menu.says}</p>
          {tab && <p className="mt-0.5 text-[.9375rem] leading-5.5 font-medium">{tab}</p>}
        </div>
        <Health />
        <span className="flex h-10 items-center"><Balance /></span>
        <Button variant="ghost" aria-label="Close" onClick={counter.shut} className="size-10 rounded-full bg-muted"><Sf name="xmark" className="size-5" /></Button>
      </header>
      <Page inside={inside}>
        {menu.sections.map((s) => (
          <section key={s.says} aria-label={s.says} className="@container mt-5 first:mt-0">
            <h3 className="mb-3 text-xl leading-7 font-bold tracking-tight">{s.says}</h3>
            <div className="grid grid-cols-1 gap-x-5 gap-y-7 @min-[19rem]:grid-cols-2 @min-[54rem]:grid-cols-4">{s.dishes.map(served).map((d) => <Plate key={d.id} d={d} old={old} way={way(d)} enjoyed={enjoyed === d.id} take={take} />)}</div>
          </section>
        ))}
      </Page>
      <footer className="flex h-16 shrink-0 items-center justify-end gap-5 border-t border-border text-sm text-muted-foreground thumbs:hidden">
        <span className="flex items-center gap-2"><Cap keys={["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"]} buttons={["Gamepad_Left2D"]} />Choose</span>
        <span className="flex items-center gap-2"><Cap keys={["Enter"]} buttons={["Gamepad_FaceButton_Bottom"]} />Order</span>
        <span className="flex items-center gap-2"><Cap keys={["Escape"]} buttons={["Gamepad_FaceButton_Right"]} />Close</span>
      </footer>
    </div>
  );
};
