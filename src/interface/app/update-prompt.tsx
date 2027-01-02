import { useEffect, useSyncExternalStore } from "react";
import { input } from "../../base/core/controls.ts";
import { toasts } from "../hud/toasts.ts";
import { useView } from "../hud/view.ts";
import { newer } from "./update-prompt.ts";

const STAYS = 20_000,
  ID = "renew";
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
export const Waits = () => {
  const { waits, later, calm } = useSyncExternalStore(newer.on, newer.get);
  return waits && (later || !calm) ? (
    <i
      aria-hidden
      className="pointer-events-none! absolute top-0 right-0 size-2.75 rounded-full bg-tint ring-2 ring-white dark:ring-[#1c1c1e]"
    />
  ) : null;
};
