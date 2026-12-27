import { cityOf } from "../cities/city";
import { z } from "zod";
import { see } from "../chrome/view";
import { post } from "../chrome/toasts.ts";
import { on } from "../events/on.ts";
import { world } from "../core/world";
import { cap } from "../chrome/glyphs";
import { glyphs, keyOn } from "../controls/family.ts";
import { onHappen } from "../core/happens.ts";
import { driving, driftHint } from "../rides/drift.ts";
import { say } from "../shell/words.ts";
import hints from "./hints.json";
import { line } from "./rules.ts";

const KEY = "discovered",
  EVERY = 1000,
  STAYS = 7000,
  OPENS = 9,
  SHUTS = 17;
const kept = (): string[] => {
  try {
    return z.array(z.string()).parse(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
};
/** Small lines about what else there is. `calm`: nothing is on that they would disturb. What he has found himself is not said any more. */
export const discover = ({
  me,
  calm,
  day,
}: {
  me: { x: number; y: number; indoors: number | null };
  calm: () => boolean;
  day: () => number;
}): void => {
  const told = new Set(kept());
  let t = 0,
    last = -Infinity;
  const knows = (id: string): void => {
    if (told.has(id)) return;
    told.add(id);
    localStorage.setItem(KEY, JSON.stringify([...told]));
  };
  world.on((now, was) => {
    if (now.style !== was.style) knows("cities");
    if (now.month !== was.month) knows("months");
    if (now.game !== "none" && was.game === "none") knows("games");
  });
  const driveKey = "car seconds",
    saved = Number(sessionStorage.getItem(driveKey)) || 0;
  onHappen(({ what }) => {
    if (what === "drifted") knows(hints.drift.id);
  });
  addEventListener("pagehide", () => {
    if (driving.found) knows(hints.drift.id);
    if (driving.seconds > 0) sessionStorage.setItem(driveKey, String(saved + driving.seconds));
  });
  setInterval(() => {
    if (driving.found) knows(hints.drift.id);
    const free =
      see("ready") &&
      !document.hidden &&
      see("sheet") === "none" &&
      see("map") !== "large" &&
      !see("finding") &&
      !see("telling") &&
      !see("sizing") &&
      see("hint") === null &&
      see("duel") === null;
    if (!free) return;
    t += EVERY / 1000;
    if (!calm() || me.indoors !== null) return;
    const { style, month, hour, camera } = world.get();
    if (camera === "photo") return;
    if (!told.has(hints.drift.id) && driftHint(saved + driving.seconds, driving.now)) {
      const binding = see("keys").find((c) => c.action === "jump"),
        family = see("family"),
        key = keyOn(family, binding?.gamepad),
        device = see("device"),
        brake = say("Brake");
      const button =
        device === "pad" && key
          ? glyphs[family][key]?.[1]
          : device === "mouse" && binding?.keyboard[0]
            ? cap(binding.keyboard[0])
            : null;
      last = t;
      knows(hints.drift.id);
      post({
        title: say(hints.drift.says).replace("{brake}", button ? `${brake} (${button})` : brake),
        symbol: hints.drift.symbol,
        least: STAYS,
      });
      return;
    }
    const { events, streets, open } = cityOf(style),
      [event] = events ? on(Math.round(month), hour, streets, day()) : [],
      one = line(told, {
        t,
        last,
        x: me.x,
        y: me.y,
        open: open && hour >= OPENS && hour < SHUTS,
        event: event?.name ?? null,
      });
    if (!one) return;
    last = t;
    knows(one.id);
    post({ title: one.says, symbol: one.symbol, least: STAYS });
  }, EVERY);
};
