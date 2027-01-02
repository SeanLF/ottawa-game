import { cn } from "cn";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { past } from "../../base/core/old-city-check.ts";
import { world } from "../../base/core/world-settings.ts";
import { rove, wayOf } from "../../interface/hud/focus-navigation.ts";
import { Sf } from "../../interface/hud/glyphs.tsx";
import { type Inside, Page } from "../../interface/hud/page.tsx";
import { Cap, Hint, useThumbs } from "../../interface/hud/stick-navigation.tsx";
import { Button } from "../../interface/hud/ui/button.tsx";
import { Dialog, DialogContent, DialogTitle } from "../../interface/hud/ui/dialog.tsx";
import { Glide } from "../../interface/hud/ui/sliding-highlight.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../interface/hud/ui/tabs.tsx";
import { useView } from "../../interface/hud/view.ts";
import { money } from "../money/rules.ts";
import { counter } from "./checkout.ts";
import { Order } from "./food-order.tsx";
import { atOnce, bars, bought, lasts, many, sells, sold, type Trade, tagged, type Ware } from "./rules.ts";
import { About, Balance, Tiles, usePurse, WareTile } from "./ware-tile.tsx";

type Side = "buy" | "sell";
const SIDES: readonly Side[] = ["buy", "sell"],
  SAYS: Record<Side, string> = { buy: "Buy", sell: "Sell" };
const Counter = ({ name, trade, inside }: { name: string; trade: Trade; inside: Inside }) => {
  const [side, turnTo] = useState<Side>("buy"),
    { money: cash, goods } = usePurse(),
    old = past(),
    { who } = useSyncExternalStore(world.on, world.get),
    { all, back } = useMemo(
      () => ({
        all: sold(trade).map((w) => tagged(w, trade, name)),
        back: bought(trade).map((w) => tagged(w, trade, name)),
      }),
      [trade, name],
    ),
    mine = back.filter((w) => many(goods, w) > 0),
    list = side === "buy" ? all : mine,
    [last, look] = useState<Ware>(all[0]),
    at = list.find((w) => w.id === last.id) ?? list.at(0),
    verbs = trade.verbs ?? SAYS;
  const turn = useCallback(() => turnTo((s) => (s === "buy" ? "sell" : "buy")), []);
  useThumbs({ page: side, inside, leads: "tiles", turn });
  useEffect(() => {
    if (document.activeElement === document.body && inside.current) rove(inside.current, [0, 0]);
  }, [list.length, inside]);
  const why = (w: Ware) => bars(w, cash, goods, old, who),
    price = (w: Ware) => money(side === "buy" ? w.price : sells(w).sum, old);
  return (
    <Tabs
      value={side}
      onValueChange={(v) => turnTo(v as Side)}
      className="mx-auto h-full w-full max-w-[84rem] gap-0 px-9 max-sm:px-4"
    >
      <header className="flex shrink-0 items-center gap-3 pt-6 pb-3">
        <DialogTitle className="mr-3 max-w-[40%] truncate text-xl leading-10 font-bold tracking-tight">
          {name}
        </DialogTitle>
        <Hint action="lasttab" />
        <TabsList variant="line" className="chooses h-10! gap-1 p-0">
          <Glide on="[data-active]" className="thumb rounded-full! bg-pressed! shadow-none!" />
          {SIDES.map((one) => (
            <TabsTrigger
              key={one}
              value={one}
              className="relative z-1 h-10! flex-none rounded-full bg-transparent! px-4 text-[.9375rem] font-semibold after:hidden data-active:text-foreground!"
            >
              {verbs[one]}
            </TabsTrigger>
          ))}
        </TabsList>
        <Hint action="nexttab" />
        <span className="flex-1" />
        <Balance />
        <Button variant="ghost" aria-label="Close" onClick={counter.shut} className="size-10 rounded-full bg-muted">
          <Sf name="xmark" className="size-5" />
        </Button>
      </header>
      <TabsContent value={side} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Page
          inside={inside}
          aside={
            at &&
            (side === "buy" ? (
              <About
                w={at}
                says={trade.verbs ? `${verbs.buy} ${price(at)}` : `Buy for ${price(at)}`}
                act={() => counter.buy(at)}
                why={why(at)}
              />
            ) : (
              <About
                w={at}
                says={trade.verbs ? `${verbs.sell} ${price(at)}` : `Sell for ${price(at)}`}
                act={() => counter.sell(at)}
              />
            ))
          }
        >
          {list.length ? (
            <Tiles>
              {list.map((w) => (
                <WareTile
                  key={w.id}
                  w={w}
                  at={w === at}
                  on={side === "buy" && lasts(w) && many(goods, w) > 0}
                  muted={side === "buy" && cash < w.price && !(lasts(w) && many(goods, w))}
                  count={lasts(w) || atOnce(w) ? 0 : many(goods, w)}
                  tag={side === "buy" && lasts(w) && many(goods, w) ? "Yours" : price(w)}
                  look={look}
                  take={side === "buy" ? counter.buy : counter.sell}
                />
              ))}
            </Tiles>
          ) : (
            <p className="grid min-h-[55dvh] place-content-center text-center text-lg font-semibold text-balance">
              Nothing to sell here.
            </p>
          )}
        </Page>
      </TabsContent>
      <footer
        className={cn(
          "flex h-16 shrink-0 items-center justify-end gap-5 border-t border-border text-sm text-muted-foreground thumbs:hidden",
        )}
      >
        <span className="flex items-center gap-2">
          <Cap keys={["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"]} buttons={["Gamepad_Left2D"]} />
          Choose
        </span>
        <span className="flex items-center gap-2">
          <Cap keys={["Escape"]} buttons={["Gamepad_FaceButton_Right"]} />
          Close
        </span>
      </footer>
    </Tabs>
  );
};
export const Till = () => {
  const open = useView("sheet") === "shop",
    shop = useSyncExternalStore(counter.on, counter.get),
    popup = useRef<HTMLDivElement>(null),
    inside = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    return () => {
      counter.left();
    };
  }, [open]);
  const keys = (e: KeyboardEvent): void => {
    const way = wayOf(e.nativeEvent),
      all = inside.current,
      from = e.target as HTMLElement;
    if (!way || !all || e.defaultPrevented || (from.closest("[role=tablist]") && way[0])) return;
    e.preventDefault();
    rove(all, way);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(on) => {
        if (!on) counter.shut();
      }}
    >
      <DialogContent
        ref={popup}
        showCloseButton={false}
        onKeyDown={keys}
        initialFocus={() => (popup.current?.contains(document.activeElement) ? false : popup.current)}
        className="menu inset-0 top-0! left-0! block h-dvh max-w-none! translate-0! rounded-none bg-(--well) pt-[env(safe-area-inset-top)] pr-[var(--side-r)] pb-[env(safe-area-inset-bottom)] pl-[var(--side-l)] shadow-none! backdrop-blur-2xl backdrop-saturate-150 data-ending-style:scale-100 data-starting-style:scale-102"
      >
        {shop?.menu ? (
          <Order shop={shop} menu={shop.menu} inside={inside} />
        ) : (
          shop?.trade && <Counter name={shop.name} trade={shop.trade} inside={inside} />
        )}
      </DialogContent>
    </Dialog>
  );
};
