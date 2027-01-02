import { input } from "../../../base/core/controls.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { alarm } from "../../../life/traffic/alarm.ts";
import { rumble } from "../../player/haptics.ts";
import type { Spot, View } from "..";
import { solemn } from "../protected-places.ts";
import { bombs } from "./bombs.ts";
import { felt, grenades, hidden } from "./grenades.ts";
import { takesHeart } from "./player-hearts.ts";
import type { RoundState } from "./round-state.ts";
import type { Strike } from "./zombie-hits.ts";
import type { Being } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

interface Needs {
  setting: Setting;
  minds: Minds;
  hit: Strike;
}

const near = (b: Spot, at: Spot): number => Math.hypot(b.x - at.x, b.y - at.y);

const burns = (state: RoundState, at: Spot, t: number, wall: View["wall"]): void => {
  const far = near(me, at);
  rumble("shot", Math.max(0, 1 - far / 25), Math.max(0, 1 - far / 25), 320);
  if (far >= grenades.hurts || state.over || t < state.unhurt || hidden(at, me, wall)) return;
  takesHeart(state, t);
  state.by = "Your own grenade";
  state.shove = { x: ((me.x - at.x) / (far || 1)) * 3, y: ((me.y - at.y) / (far || 1)) * 3 };
};

const striking = (state: RoundState, { setting: { crowd }, minds, hit }: Needs) => {
  const throws = (b: Being, at: Spot, far: number, push: number): void => {
    if (push > 0)
      hit(minds.target(b), "chest", {
        way: { x: (b.x - at.x) / (far || 1), y: (b.y - at.y) / (far || 1), z: 0.3 },
        high: 1,
        side: "middle",
        push,
      });
  };
  return (at: Spot, wall: View["wall"]): void => {
    for (const b of state.undead) {
      const far = near(b, at);
      throws(b, at, far, solemn(b) || hidden(at, b, wall) ? 0 : felt(far));
    }
    for (const b of [...crowd.people, ...crowd.dogs()])
      if (minds.isWell(b) && near(b, at) < grenades.reaches * 2) minds.mindOf(b).duck = uni.uT.value;
  };
};

const blasting = (state: RoundState, needs: Needs, view: View) => {
  const strikes = striking(state, needs);
  return (at: Spot): void => {
    const t = uni.uT.value,
      wall = view.wall ?? (() => false);
    strikes(at, wall);
    needs.minds.draws(at.x, at.y, grenades.far, t);
    alarm.raise({ kind: "shot", x: at.x, y: at.y, by: "player", t });
    burns(state, at, t, wall);
  };
};

export const ignoresThrows = (): void => {
  input.on("throw", () => false);
};

export const grenadeThrows = (state: RoundState, needs: Needs) => {
  const { stage, sounds } = needs.setting,
    { view } = stage,
    lobs = view && bombs(view, (x, y) => stage.ground(x, y) ?? stage.pose().z, sounds, blasting(state, needs, view));
  input.on("throw", () => {
    if (state.stopped || state.over || state.pocket < 1 || solemn(me) || !stage.player() || !lobs?.throws())
      return false;
    state.pocket -= 1;
    return true;
  });
  return lobs;
};
