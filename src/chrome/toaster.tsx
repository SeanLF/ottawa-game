import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { useEffect } from "react";
import { Keys, Sf } from "./glyphs";
import type { Link } from "./tabs.ts";
import { busy as fights, hold, leads, MOST, type News, toasts } from "./toasts.ts";
import { Toast, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./ui/toast";
import { useView } from "./view";

/** An achievement or a new level: what it is, the joke over the whole width, and what it brings him. The line at the foot runs out when the card goes, and stops while he points at it, as the clock of the card does. */
const Honour = ({ news }: { news: News }) => (
  <>
    <div className="px-3.5 pt-3 pb-3.5 thumbs:low:pt-2.5 thumbs:low:pb-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#f1591d] text-white"><Sf name={news.level ? news.symbol ?? "chart.bar.fill" : "trophy.fill"} className="size-5" /></span>
        <div className="min-w-0 flex-1"><p className="text-xs leading-4 font-medium text-muted-foreground">{news.level ? `Level ${news.level}` : "New achievement"}</p><ToastTitle className="text-base text-balance" />{news.did && <p className="text-sm leading-4.5 text-muted-foreground">{news.did}</p>}</div>
        {news.to && <Keys action="menu" className="size-6 shrink-0 self-start" />}
      </div>
      {news.line && <ToastDescription className="mt-2.5 text-[.9375rem] leading-5.5 thumbs:low:mt-1.5 thumbs:low:text-sm thumbs:low:leading-4.5" />}
      {news.reward && <p className="mt-2.5 border-t pt-2.5 text-sm leading-5 text-pretty thumbs:low:hidden"><b className="mr-1.5 font-semibold">{news.level ? "Effect" : "Your reward"}</b><span className="text-muted-foreground">{news.reward}</span></p>}
    </div>
    <i aria-hidden style={{ animationDuration: `${news.stays ?? 0}ms` }} className="absolute bottom-0 left-0 h-0.75 w-full origin-left animate-runs bg-[#f1591d] in-[[data-slot=toast-viewport]:hover]:[animation-play-state:paused]" />
  </>
);
const Pile = ({ open }: { open: (to: Link) => void }) => ToastPrimitive.useToastManager<News>().toasts.map((toast) => (
  <Toast key={toast.id} toast={toast} className={cn(toast.data?.to && "cursor-pointer", !toast.description && !toast.data?.feat && !toast.data?.level && "w-max max-w-full")} onClick={() => { const to = toast.data?.to; if (to) { toasts.close(toast.id); leads(); open(to); } }}>
    {toast.data?.feat || toast.data?.level ? <ToastContent className="block overflow-hidden rounded-[inherit] p-0"><Honour news={toast.data} /></ToastContent> : <ToastContent>
      {toast.data?.symbol && <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", toast.data.rings ? "bg-[#f1591d] text-white" : "bg-muted")}><Sf name={toast.data.symbol} className="size-4.5" /></span>}
      <div className="min-w-0 flex-1 self-center">
        <ToastTitle className={cn(!toast.description && "text-sm leading-4.5 font-normal")} />
        <ToastDescription />
      </div>
      {toast.data?.to && <Keys action="menu" className="size-6" />}
    </ToastContent>}
  </Toast>
));
/** What the city tells him, bottom left, over his hearts and his gun. */
export const Toaster = ({ open }: { open: (to: Link) => void }) => {
  const game = useView("game"), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large", useView("step") !== "", !useView("ready"), useView("wheel") !== null, useView("radio").dial !== null, !!game?.title].some(Boolean);
  const duel = useView("duel"), hot = (game?.leaves?.now ?? 0) > 0 || duel !== null;
  useEffect(() => { hold(busy); }, [busy]);
  useEffect(() => { fights(hot); }, [hot]);
  return (
    <ToastProvider toastManager={toasts} limit={MOST}>
      <ToastViewport className={cn("pointer-events-none! relative mb-2 thumbs:order-last thumbs:mb-0 thumbs:low:absolute! thumbs:low:top-0 thumbs:low:left-12 transition-opacity duration-200 *:pointer-events-auto", busy && "opacity-0 *:pointer-events-none")}><Pile open={open} /></ToastViewport>
    </ToastProvider>
  );
};
