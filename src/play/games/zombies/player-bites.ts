import { me, uni } from "../../../base/core/runtime-globals.ts";
import { rumble } from "../../player/haptics.ts";
import { kit } from "../../shops/owned-items.ts";
import { heartsOf, STEP_BACK, takesHeart } from "./player-hearts.ts";
import type { RoundState } from "./round-state.ts";
import { type Being, isDog } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";
import { shoved } from "./zombie-shove.ts";

export const playerBites = (state: RoundState, { setting, minds }: { setting: Setting; minds: Minds }) => {
  const { stage, rules, sounds, sorts } = setting;
  const mendsSelf = (t: number): void => {
    const one = kit.mends();
    if (one) {
      state.bitten = Math.max(0, state.bitten - (one.gives.mends ?? 0));
      sounds.gains();
      Object.assign(state.found, { t, says: `You opened your ${one.says.toLowerCase()}.` });
    }
  };
  return (b: Being): void => {
    const t = uni.uT.value;
    if (t < state.unhurt || state.over) return;
    takesHeart(state, t);
    if (state.bitten === heartsOf(state, rules) - 1) mendsSelf(t);
    const { sort, kind } = minds.mindOf(b),
      { shoves, one } = sorts[sort];
    state.by = isDog(b) ? "A dog" : kind.hit === "cured" ? "Somebody bitten" : one;
    state.side = Math.sin(Math.atan2(me.y - b.y, me.x - b.x) - me.look) > 0 ? 1 : -1;
    const way =
      stage.view && shoved(stage.view.wall, me.x, me.y, Math.atan2(me.y - b.y, me.x - b.x), shoves / STEP_BACK);
    state.shove = way === null ? { x: 0, y: 0 } : { x: Math.cos(way) * shoves, y: Math.sin(way) * shoves };
    sounds.bitten();
    rumble("bite", 1, 1, 260);
  };
};
