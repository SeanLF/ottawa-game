import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { type CSSProperties, useEffect, useSyncExternalStore } from "react";
import { recorded } from "../sound/told.ts";
import { ease } from "./ease.ts";
import { Keys, Sf } from "./glyphs";
import type { Link } from "./tabs.ts";
import { busy as fights, hold, leads, MOST, type News, toasts } from "./toasts.ts";
import { Toast, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "./ui/toast";
import { newer } from "../shell/newer.ts";
import { useNewer } from "../shell/newer.tsx";
import { Button } from "./ui/button";
import { useView } from "./view";

/** An achievement or a new level: what it is, the joke over the whole width, and what it brings him. Under his thumbs it is small, and a tap shows the rest in the menu. The line at the foot runs out when the card goes, and stops while he points at it, as the clock of the card does. */
/** On a phone the card is a pill with the name when a voice reads the rest, and for a level. Nobody can ask a phone how loud it is, only whether the game itself makes a sound. */
const useBrief = (news: News | undefined): boolean => {
  const mute = useView("mute"),
    loud = useSyncExternalStore(ease.on, () => ease.get().loud);
  return !!news && (news.level !== undefined || (!!news.feat && !mute && loud > 0 && recorded(news.feat)));
};
const SHORT = "low:hidden slim:hidden thumbs:hidden";
const Honour = ({ news, brief }: { news: News; brief: boolean }) => (
  <>
    <div
      className={cn(
        "px-3.5 pt-3 pb-3.5 thumbs:p-2.5 thumbs:pr-3.5",
        brief && "low:py-1.5 low:pr-4 low:pl-1.5 slim:py-1.5 slim:pr-4 slim:pl-1.5",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] thumbs:size-8 low:size-8 low:rounded-full slim:size-8 slim:rounded-full bg-[#f1591d] text-white">
          <Sf name={news.level ? (news.symbol ?? "chart.bar.fill") : "trophy.fill"} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-4 font-medium text-muted-foreground">
            {news.level ? `Level ${news.level}` : "New achievement"}
          </p>
          <ToastTitle
            className={cn(
              "text-base text-balance thumbs:text-[.9375rem]",
              brief && "low:text-sm low:leading-4.5 slim:text-sm slim:leading-4.5",
            )}
          />
          {news.did && (
            <p className={cn("text-sm leading-4.5 text-muted-foreground thumbs:hidden", brief && SHORT)}>{news.did}</p>
          )}
        </div>
        {news.to && <Keys action="menu" className="size-6 shrink-0" />}
      </div>
      {news.line && (
        <ToastDescription className={cn("mt-2.5 text-[.9375rem] leading-5.5 thumbs:hidden", brief && SHORT)} />
      )}
      {news.reward && (
        <p className={cn("mt-2.5 border-t pt-2.5 text-sm leading-5 text-pretty thumbs:hidden", brief && SHORT)}>
          <b className="mr-1.5 font-semibold">{news.level ? "Effect" : "Your reward"}</b>
          <span className="text-muted-foreground">{news.reward}</span>
        </p>
      )}
    </div>
    <i
      aria-hidden
      style={{ animationDuration: `${news.stays ?? 0}ms` }}
      className={cn(
        "absolute bottom-0 left-0 h-0.75 w-full origin-left animate-runs bg-[#f1591d] in-[[data-slot=toast-viewport]:hover]:[animation-play-state:paused]",
        brief && "low:hidden slim:hidden",
      )}
    />
  </>
);
/** On a phone a card of one line is a slim pill: its picture has no tile, and he sends it away with a swipe. */
const LINE =
  "low:min-h-9 low:items-center low:gap-2 low:px-3 low:py-1.5 slim:min-h-9 slim:items-center slim:gap-2 slim:px-3 slim:py-1.5 thumbs:min-h-10";
/** One with a second line is as low as a pill of two lines, and as wide as its words. */
const PAIR =
  "low:items-center low:gap-2.5 low:py-1.5 low:pr-4 low:pl-1.5 slim:items-center slim:gap-2.5 slim:py-1.5 slim:pr-4 slim:pl-1.5";
/** When it goes back up. What a voice reads out needs only its name. Under a finger the notice of a new version covers buttons, and the menu keeps its dot. */
const leavesAt = (news: News | undefined, brief: boolean, glass: boolean): number =>
  brief && (news?.feat || news?.level)
    ? 5000
    : news?.renews && glass
      ? 6000
      : Math.max(2000, (news?.stays ?? 5000) - 350);
const Pile = ({ open }: { open: (to: Link) => void }) => {
  const device = useView("device"),
    pad = device === "pad",
    glass = device === "touch",
    { toasts: shown } = ToastPrimitive.useToastManager<News>(),
    brief = useBrief(shown.find((one) => one.data?.feat || one.data?.level)?.data);
  const asks = (news: News | undefined, title: unknown): boolean => pad && !!news?.renews && title !== "Loading";
  return shown.map((toast) => (
    <Toast
      key={toast.id}
      toast={toast}
      style={{ "--leaves": `${leavesAt(toast.data, brief, glass)}ms` } as CSSProperties}
      className={cn(
        "low:left-0 low:mx-auto low:animate-drops slim:left-0 slim:mx-auto slim:animate-drops thumbs:slim:bg-popover motion-reduce:animate-none",
        toast.description &&
          !toast.data?.feat &&
          !toast.data?.level &&
          "low:w-max low:max-w-full low:rounded-[1.375rem] slim:w-max slim:max-w-full slim:rounded-[1.375rem]",
        (toast.data?.to || toast.data?.renews) && "cursor-pointer",
        !toast.description &&
          !toast.data?.feat &&
          !toast.data?.level &&
          "w-max max-w-full low:rounded-full slim:rounded-full",
        brief &&
          (toast.data?.feat || toast.data?.level) &&
          "low:w-max low:max-w-full low:rounded-full slim:w-max slim:max-w-full slim:rounded-full",
      )}
      onClick={() => {
        if (toast.data?.renews) {
          newer.ask();
          return;
        }
        const to = toast.data?.to;
        if (to) {
          toasts.close(toast.id);
          leads();
          open(to);
        }
      }}
    >
      {toast.data?.feat || toast.data?.level ? (
        <ToastContent className="relative block overflow-hidden rounded-[inherit] p-0">
          <Honour news={toast.data} brief={brief} />
        </ToastContent>
      ) : (
        <ToastContent
          className={cn(Boolean(toast.description) ? [PAIR, !toast.data?.symbol && "low:pl-4 slim:pl-4"] : LINE)}
        >
          {toast.data?.symbol && !asks(toast.data, toast.title) && (
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-lg low:rounded-full slim:rounded-full",
                toast.data.rings ? "bg-[#f1591d] text-white" : "bg-muted",
                !toast.description && [
                  "low:size-5 slim:size-5",
                  !toast.data.rings && "low:bg-transparent slim:bg-transparent",
                ],
              )}
            >
              <Sf name={toast.data.symbol} className={cn("size-4.5", !toast.description && "low:size-4 slim:size-4")} />
            </span>
          )}
          <div className={cn("min-w-0 flex-1 self-center", asks(toast.data, toast.title) && "sr-only")}>
            <ToastTitle
              className={cn(
                Boolean(toast.description)
                  ? "low:text-sm low:leading-4.5 slim:text-sm slim:leading-4.5"
                  : "text-sm leading-4.5 font-normal low:text-[0.8125rem] slim:text-[0.8125rem]",
              )}
            />
            <ToastDescription className="low:text-xs low:leading-4 slim:text-xs slim:leading-4" />
          </div>
          {toast.data?.to && (
            <span className="flex self-center">
              <Keys action="menu" className="size-6" />
            </span>
          )}
          {toast.data?.renews && (
            <>
              <span className="flex items-center gap-2 self-center text-sm">
                {(!pad || asks(toast.data, toast.title)) && (
                  <Keys action="renew" className="size-6 low:size-5 slim:size-5" />
                )}
                {asks(toast.data, toast.title) && <span aria-hidden>to update</span>}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Later"
                title="Later"
                onClick={(e) => {
                  e.stopPropagation();
                  toasts.close(toast.id);
                }}
                className={cn("-mr-1.5 self-center thumbs:hidden low:hidden slim:hidden", pad && "hidden")}
              >
                <Sf name="xmark" className="size-3" />
              </Button>
            </>
          )}
        </ToastContent>
      )}
    </Toast>
  ));
};
/** What the city tells him, top right under the buttons, as a computer or a phone shows its messages. */
export const Toaster = ({ open }: { open: (to: Link) => void }) => {
  const game = useView("game"),
    busy = [
      useView("finding"),
      useView("telling"),
      useView("sheet") !== "none",
      useView("map") === "large",
      useView("step") !== "",
      !useView("ready"),
      useView("wheel") !== null,
      useView("radio").dial !== null,
      !!game?.title,
    ].some(Boolean);
  const glass = useView("device") === "touch",
    duel = useView("duel"),
    hot = (game?.leaves?.now ?? 0) > 0 || duel !== null;
  useNewer();
  useEffect(() => {
    hold(busy);
  }, [busy]);
  useEffect(() => {
    fights(hot);
  }, [hot]);
  return (
    <ToastProvider toastManager={toasts} limit={MOST}>
      <ToastViewport
        className={cn(
          "pointer-events-none! relative thumbs:w-68 thumbs:slim:w-[calc(100vw-11rem)] transition-opacity duration-200 *:pointer-events-auto",
          glass ? "slim:w-[calc(100vw-1.75rem)]!" : "slim:w-[calc(100vw-8rem)]",
          busy && "opacity-0 *:pointer-events-none",
        )}
      >
        <Pile open={open} />
      </ToastViewport>
    </ToastProvider>
  );
};
