import { versionOf } from "../../../base/city-styles/city.ts";
import { type Climate, climate, type Live, ottawaNow, skiesOn } from "../../../base/core/calendar.ts";
import { world } from "../../../base/core/world-settings.ts";
import { weatherNow } from "../../../interface/browser-page/live-weather.ts";

const CLOCK = 20_000,
  REPORT = 600_000;
let live: Live | null = null;
export const skies = (): Climate => {
  const { month, now, style, weather } = world.get(),
    own = versionOf(style),
    usual = { ...climate(month, now ? live : null), ...skiesOn[weather] };
  return own ? { ...usual, ...own.air } : usual;
};
export const clockwork = (): void => {
  let asked = -REPORT;
  const tick = (): void => {
    if (!world.get().now) return;
    world.set({ ...ottawaNow(new Date()), now: true });
    if (performance.now() - asked < REPORT) return;
    asked = performance.now();
    weatherNow().then(
      (l) => {
        live = l;
        if (!l) asked = -REPORT;
      },
      (e) => {
        asked = -REPORT;
        console.warn("no weather", String(e));
      },
    );
  };
  world.on((next, old) => {
    if (next.now && !old.now) tick();
  });
  setInterval(tick, CLOCK);
  tick();
};
