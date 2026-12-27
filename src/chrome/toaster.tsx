import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { useEffect } from "react";
import { Keys, Sf } from "./glyphs";
import type { Link } from "./tabs.ts";
import { busy as fights, hold, leads, MOST, type News, toasts } from "./toasts.ts";
import { Toast, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./ui/toast";
import { newer } from "../shell/newer.ts";
import { useNewer } from "../shell/newer.tsx";
import { Button } from "./ui/button";
import { useView } from "./view";

/** An achievement or a new level: what it is, the joke over the whole width, and what it brings him. Under his thumbs it is small, and a tap shows the rest in the menu. The line at the foot runs out when the card goes, and stops while he points at it, as the clock of the card does. */
const Honour = ({ news }: { news: News }) => (
  <>
    <div data-honour className="px-3.5 pt-3 pb-3.5 thumbs:p-2.5 thumbs:pr-3.5">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] thumbs:size-8 bg-[#f1591d] text-white"><Sf name={news.level ? news.symbol ?? "chart.bar.fill" : "trophy.fill"} className="size-5" /></span>
        <div className="min-w-0 flex-1"><p className="text-xs leading-4 font-medium text-muted-foreground">{news.level ? `Level ${news.level}` : "New achievement"}</p><ToastTitle className="text-base text-balance thumbs:text-[.9375rem]" />{news.did && <p className="text-sm leading-4.5 text-muted-foreground thumbs:hidden">{news.did}</p>}</div>
        {news.to && <Keys action="menu" className="size-6 shrink-0 self-start" />}
      </div>
      {news.line && <ToastDescription className="mt-2.5 text-[.9375rem] leading-5.5 thumbs:hidden" />}
      {news.reward && <p className="mt-2.5 border-t pt-2.5 text-sm leading-5 text-pretty thumbs:hidden"><b className="mr-1.5 font-semibold">{news.level ? "Effect" : "Your reward"}</b><span className="text-muted-foreground">{news.reward}</span></p>}
    </div>
    <i aria-hidden style={{ animationDuration: `${news.stays ?? 0}ms` }} className="absolute bottom-0 left-0 h-0.75 w-full origin-left animate-runs bg-[#f1591d] in-[[data-slot=toast-viewport]:hover]:[animation-play-state:paused]" />
  </>
);
/** On a phone a card of one line is a slim pill: its picture has no tile, and he sends it away with a swipe. */
const LINE = "low:min-h-9 low:items-center low:gap-2 low:px-3 low:py-1.5 slim:min-h-9 slim:items-center slim:gap-2 slim:px-3 slim:py-1.5 thumbs:min-h-10";
const Pile = ({ open }: { open: (to: Link) => void }) => { const pad = useView("device") === "pad"; return ToastPrimitive.useToastManager<News>().toasts.map((toast) => (
  <Toast key={toast.id} toast={toast} className={cn((toast.data?.to || toast.data?.renews) && "cursor-pointer", !toast.description && !toast.data?.feat && !toast.data?.level && "w-max max-w-full low:rounded-full slim:rounded-full")} onClick={() => { if (toast.data?.renews) { newer.ask(); return; } const to = toast.data?.to; if (to) { toasts.close(toast.id); leads(); open(to); } }}>
    {toast.data?.feat || toast.data?.level ? <ToastContent className="relative block overflow-hidden rounded-[inherit] p-0"><Honour news={toast.data} /></ToastContent> : <ToastContent className={cn(!toast.description && LINE)}>
      {toast.data?.symbol && <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", toast.data.rings ? "bg-[#f1591d] text-white" : "bg-muted", !toast.description && ["low:size-5 slim:size-5", !toast.data.rings && "low:bg-transparent slim:bg-transparent"])}><Sf name={toast.data.symbol} className={cn("size-4.5", !toast.description && "low:size-4 slim:size-4")} /></span>}
      <div className={cn("min-w-0 flex-1 self-center", /** The arrow and the button to press say it already. */ pad && toast.data?.renews && "sr-only")}>
        <ToastTitle className={cn(!toast.description && "text-sm leading-4.5 font-normal low:text-[0.8125rem] slim:text-[0.8125rem]")} />
        <ToastDescription />
      </div>
      {toast.data?.to && <span className="flex self-center"><Keys action="menu" className="size-6" /></span>}
      {toast.data?.renews && <><span className="flex self-center"><Keys action="renew" className="size-6 low:size-5 slim:size-5" /></span><Button variant="ghost" size="icon-sm" aria-label="Later" title="Later" onClick={(e) => { e.stopPropagation(); toasts.close(toast.id); }} className="-mr-1.5 self-center thumbs:hidden low:hidden slim:hidden"><Sf name="xmark" className="size-3" /></Button></>}
    </ToastContent>}
  </Toast>
)); };
/** What the city tells him, top right under the buttons, as a computer or a phone shows its messages. */
export const Toaster = ({ open }: { open: (to: Link) => void }) => {
  const game = useView("game"), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large", useView("step") !== "", !useView("ready"), useView("wheel") !== null, useView("radio").dial !== null, !!game?.title].some(Boolean);
  const duel = useView("duel"), hot = (game?.leaves?.now ?? 0) > 0 || duel !== null;
  useNewer();
  useEffect(() => { hold(busy); }, [busy]);
  useEffect(() => { fights(hot); }, [hot]);
  return (
    <ToastProvider toastManager={toasts} limit={MOST}>
      <ToastViewport className={cn("pointer-events-none! relative thumbs:w-68 thumbs:slim:w-[calc(100vw-11rem)] transition-opacity duration-200 *:pointer-events-auto", busy && "opacity-0 *:pointer-events-none")}><Pile open={open} /></ToastViewport>
    </ToastProvider>
  );
};
