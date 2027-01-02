import { PUBLIC } from "../../base/core/public-paths.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { renewed } from "../../base/quality/crash-history.ts";
import { handheld } from "../../base/quality/settings.ts";
import { awake as staysOn } from "../../base/quality/wake-lock.ts";
import { left } from "../../play/saves/game-left.ts";
import { aside, buildOf, upToDate } from "../browser-page/new-build-check.ts";
import { moveOn } from "./address-move.ts";
import { faultOf } from "./fault-reports.ts";
import { tell } from "./feedback-form.ts";
import { live } from "./live-city-updates.ts";
import { onRelease } from "./player-count.ts";
import { arrived } from "./share-links.ts";
import { newer, seldom, touches, unseen } from "./update-prompt.ts";

const SELDOM = 600_000,
  OFTEN = 5000,
  SPREAD = 25000;

export const touching = () => {
  const touched = touches();
  for (const kind of ["pointerdown", "keydown", "wheel", "touchstart"])
    addEventListener(kind, touched.touch, { capture: true, passive: true });
  addEventListener(
    "pointermove",
    (e) => {
      if (e.movementX || e.movementY) touched.touch();
    },
    true,
  );
  if (handheld) staysOn(touched.quiet);
  return touched;
};

export const pageFiles = (): Set<string> =>
  new Set(
    [...document.querySelectorAll("script[src], link[href]")].map(
      (e) => e.getAttribute("src") ?? e.getAttribute("href") ?? "",
    ),
  );

export const updating = ({
  mine,
  touched,
  walker,
  leaves,
  open,
}: {
  mine: Set<string>;
  touched: { quiet: () => number };
  walker: { pose: () => { ride: unknown }; trip: () => unknown };
  leaves: () => number;
  open: () => boolean;
}): void => {
  const address = arrived(location.search);
  if (address !== null) history.replaceState(null, "", location.pathname + address);
  let line: EventSource | null = null;
  const listen = () => {
    if (PUBLIC) return;
    line?.close();
    line = new EventSource(aside("/news", location));
    for (const name of ["fresh", "build"]) line.addEventListener(name, () => check());
  };
  const playing = (): boolean =>
    world.get().game !== "none" || walker.pose().ride !== null || !!walker.trip() || leaves() > 0;
  setInterval(() => {
    newer.calm(!playing());
  }, 1000);
  const newest = upToDate({
    mine,
    ask: async () => {
      const r = await fetch("/", { cache: "no-store", signal: AbortSignal.timeout(4000) });
      return r.ok ? r.text() : "";
    },
    may: () =>
      unseen({
        hidden: document.hidden,
        quiet: touched.quiet(),
        playing: playing(),
        later: newer.get().later,
        held: handheld && open(),
      }),
    waits: newer.wait,
    asked: () => newer.get().asked,
    reload: () => {
      if (handheld) renewed();
      moveOn(
        () => !newer.get().asked && tell.writing(),
        (step) => {
          console.warn("update:", step);
          void live.send(faultOf(`update: ${step}`, buildOf(mine)));
        },
      );
    },
    stillHere: () => {
      window.stop();
      listen();
      live.follow();
    },
  });
  const check = (): void => {
    if (newer.get().asked || !tell.writing()) void newest();
  };
  newer.on(() => {
    if (newer.get().asked) check();
  });
  listen();
  setInterval(check, PUBLIC ? SELDOM : OFTEN);
  onRelease(() => {
    setTimeout(check, OFTEN + Math.random() * SPREAD);
  });
  for (const back of ["focus", "pageshow", "visibilitychange"])
    addEventListener(back, PUBLIC ? seldom(check, SELDOM) : check);
  addEventListener("pagehide", () => {
    if (!left.now) sessionStorage.setItem("me", JSON.stringify(me));
  });
};
