import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { useEffect } from "react";
import { Keys, Sf } from "./glyphs";
import type { Link } from "./tabs.ts";
import { hold, leads, MOST, type News, toasts } from "./toasts.ts";
import { Toast, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./ui/toast";
import { useView } from "./view";

const Pile = ({ open }: { open: (to: Link) => void }) => ToastPrimitive.useToastManager<News>().toasts.map((toast) => (
  <Toast key={toast.id} toast={toast} className={cn(toast.data?.to && "cursor-pointer")} onClick={() => { const to = toast.data?.to; if (to) { toasts.close(toast.id); leads(); open(to); } }}>
    <ToastContent>
      {toast.data?.symbol && <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", toast.data.rings ? "bg-[#f1591d] text-white" : "bg-muted")}><Sf name={toast.data.symbol} className="size-4.5" /></span>}
      <div className="min-w-0 flex-1 self-center">
        <ToastTitle className={cn(!toast.description && "text-sm leading-4.5 font-normal")} />
        <ToastDescription />
      </div>
      {toast.data?.to && <Keys action="menu" className="size-6" />}
    </ToastContent>
  </Toast>
));
/** What the city tells him, bottom left, over his hearts and his gun. */
export const Toaster = ({ open }: { open: (to: Link) => void }) => {
  const game = useView("game"), busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large", useView("step") !== "", !useView("ready"), useView("wheel") !== null, !!game?.title].some(Boolean), low = !!game && (game.hearts || game.counts.length > 0 || (game.keys?.length ?? 0) > 0);
  useEffect(() => { hold(busy); }, [busy]);
  return (
    <ToastProvider toastManager={toasts} limit={MOST}>
      <ToastViewport className={cn("pointer-events-none! absolute left-3.5 z-10 transition-[bottom,opacity] duration-200 *:pointer-events-auto", low ? "bottom-34 max-sm:bottom-54" : "bottom-20 max-sm:bottom-40", busy && "opacity-0 *:pointer-events-none")}><Pile open={open} /></ToastViewport>
    </ToastProvider>
  );
};
