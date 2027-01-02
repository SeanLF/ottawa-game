import { happen } from "../../../base/core/game-events.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { endDanger } from "../../../place/street/street-life/danger-state.ts";
import { rumble } from "../../player/haptics.ts";
import { hold } from "../../player/held-item.ts";
import { tempo } from "../slow-motion.ts";
import { best, better, ending } from "./game-over.ts";
import type { RoundState } from "./round-state.ts";
import { quietly, type Setting } from "./zombie-row.ts";

const FALLS = 1,
  SLOW = 0.3;

export const roundEnd = (state: RoundState, { sorts, waves, sounds }: Setting) => {
  const now = (t: number) => ({
    wave: state.wave + 1,
    lasts: state.begun < 0 ? 0 : Math.floor(t - state.begun),
    hits: Object.values(state.downs).reduce((a, n) => a + n, 0),
    run: state.run.best,
  });
  const keeps = (t: number): void => {
    if (!quietly) best.keep(better(best.read(), now(t)));
  };
  const was = best.read();
  const finish = (t: number): void => {
    const own = now(t);
    state.over = "bitten";
    endDanger();
    happen("over", "zombies lost", own.lasts);
    keeps(t);
    state.ends = {
      since: performance.now() / 1000,
      bitten: true,
      end: ending({
        now: own,
        was,
        held: state.held ? waves.length : 0,
        by: state.by,
        saved: state.saved,
        downs: Object.entries(sorts).map(([id, { says }]) => ({ says, value: state.downs[id] ?? 0 })),
      }),
    };
    state.lay = { x: me.x, y: me.y };
    state.shove = { x: 0, y: 0 };
    hold.down = true;
    tempo.slow(FALLS, SLOW);
    sounds.fall();
    rumble("bite", 1, 1, 700);
  };
  return { keeps, finish };
};
