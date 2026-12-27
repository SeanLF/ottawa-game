import { useEffect, useSyncExternalStore } from "react";
import { toasts } from "../chrome/toasts.ts";
import { useView } from "../chrome/view";
import { input } from "../core/controls";
import { newer } from "./newer.ts";

/** Milliseconds that the message stays by itself. After that the menu has it. */
const STAYS = 20_000,
  ID = "renew";
/** Says that a new version is there, once, when nothing is on, as a message like the others. He can take it, send it away, or leave it: then a point on the menu button and a row in the menu keep it. */
export const useNewer = (): void => {
  const { waits, asked, later, calm } = useSyncExternalStore(newer.on, newer.get),
    busy = [useView("finding"), useView("telling"), useView("sheet") !== "none", useView("map") === "large"].some(
      Boolean,
    ),
    here = waits && calm && !later && !busy;
  useEffect(() => {
    input.on("renew", newer.ask);
  }, []);
  useEffect(() => {
    input.layer("newer", here);
  }, [here]);
  useEffect(() => {
    if (!here) return;
    let mine = false;
    toasts.add({
      id: ID,
      title: "Update the game",
      timeout: STAYS,
      data: { title: "Update the game", symbol: "arrow.counterclockwise", renews: true },
      onClose: () => {
        if (!mine) newer.later();
      },
    });
    return () => {
      mine = true;
      toasts.close(ID);
    };
  }, [here]);
  useEffect(() => {
    if (here && asked) toasts.update(ID, { title: "Loading", timeout: 0 });
  }, [here, asked]);
};
/** The point on the menu button while a new version waits there. */
export const Waits = () => {
  const { waits, later, calm } = useSyncExternalStore(newer.on, newer.get);
  return waits && (later || !calm) ? (
    <i
      aria-hidden
      className="pointer-events-none! absolute top-0 right-0 size-2.75 rounded-full bg-tint ring-2 ring-white dark:ring-[#1c1c1e]"
    />
  ) : null;
};
