import { z } from "zod";
import { see } from "../chrome/view";
import { post } from "../chrome/toasts.ts";
import { on } from "../events/on.ts";
import { world } from "../world";
import { line } from "./rules.ts";

const KEY = "discovered", EVERY = 1000, STAYS = 7000, OPENS = 9, SHUTS = 17;
const kept = (): string[] => { try { return z.array(z.string()).parse(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { return []; } };
/** Small lines about what else there is. `calm`: nothing is on that they would disturb. What he has found himself is not said any more. */
export const discover = ({ me, calm, day }: { me: { x: number; y: number; indoors: number | null }; calm: () => boolean; day: () => number }): void => {
  const told = new Set(kept());
  let t = 0, last = -Infinity;
  const knows = (id: string): void => { if (told.has(id)) return; told.add(id); localStorage.setItem(KEY, JSON.stringify([...told])); };
  world.on((now, was) => { if (now.style !== was.style) knows("cities"); if (now.month !== was.month) knows("months"); if (now.game !== "none" && was.game === "none") knows("games"); });
  setInterval(() => {
    const free = see("ready") && !document.hidden && see("sheet") === "none" && see("map") !== "large" && !see("finding") && !see("telling") && !see("sizing") && see("hint") === null && see("duel") === null;
    if (!free) return;
    t += EVERY / 1000;
    if (!calm() || me.indoors !== null) return;
    const { style, month, hour, camera } = world.get();
    if (camera === "photo") return;
    const [event] = style === "today" || style === "solarpunk" ? on(Math.round(month), hour, style, day()) : [], one = line(told, { t, last, x: me.x, y: me.y, open: style === "today" && hour >= OPENS && hour < SHUTS, event: event?.name ?? null });
    if (!one) return;
    last = t;
    knows(one.id);
    post({ title: one.says, symbol: one.symbol, least: STAYS });
  }, EVERY);
};
