import { climate, type Climate, type Live, ottawaNow } from "./calendar";
import { world } from "./world";

const CLOCK = 20_000, REPORT = 600_000;
let live: Live | null = null;
export const skies = (): Climate => climate(world.get().month, world.get().now ? live : null);
export const clockwork = (): void => {
  let asked = -REPORT;
  const tick = (): void => {
    if (!world.get().now) return;
    world.set({ ...ottawaNow(new Date()), now: true });
    if (performance.now() - asked < REPORT) return;
    asked = performance.now();
    fetch("/weather").then((r) => r.json() as Promise<Live | null>).then((l) => { live = l; if (!l) asked = -REPORT; }, (e) => { asked = -REPORT; console.warn("no weather", String(e)); });
  };
  world.on((next, old) => { if (next.now && !old.now) tick(); });
  setInterval(tick, CLOCK);
  tick();
};
