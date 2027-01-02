import { heard } from "../../../base/core/hearing.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { lights } from "../../../interface/hud/beacon-state.ts";
import { alarm } from "../../../life/traffic/alarm.ts";
import { dread } from "../../../place/street/street-life/zombie-alarm.ts";
import type { Spot } from "..";
import type { marker } from "../objective-marker.ts";
import { solemn, wayOut } from "../protected-places.ts";
import type { Horde } from "./horde-entries.ts";
import { STEP_BACK } from "./player-hearts.ts";
import type { Weapon } from "./player-weapon.ts";
import type { RoundState } from "./round-state.ts";
import { isDog } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const ASKS = 3,
  GIFT = "#2f9e63";

export interface Frame {
  dt: number;
  ready: boolean;
  t: number;
  you: Spot | null;
  up: boolean;
}
interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  weapon: () => Weapon;
  mark: ReturnType<typeof marker> | null;
}

export const darkens = (): void => {
  lights.now = [];
  lights.close = false;
};

export const startFrame = (): Frame => ({ dt: 0, ready: false, t: 0, you: null, up: false });

export const beginFrame = (frame: Frame, state: RoundState, { stage }: Setting, dt: number, ready: boolean): void => {
  frame.dt = dt;
  frame.ready = ready;
  frame.t = uni.uT.value;
  frame.you = stage.player();
  frame.up = ready && !state.over && !!frame.you;
};

const shooting = (state: RoundState, { setting: { rules }, minds, weapon }: Needs) => {
  return ({ dt, t, up }: Frame): void => {
    const { gun, inHand } = weapon();
    if (gun?.step(dt, up && !solemn(me), state.undead.filter((b) => !solemn(b)).map(minds.target), inHand()).bang) {
      const sure = state.wrong === t;
      state.loud = { x: me.x, y: me.y, t, far: sure ? rules.panics : rules.loud, sure };
      minds.draws(me.x, me.y, rules.loud, t);
      alarm.raise({ kind: "shot", x: me.x, y: me.y, by: "player", t });
    }
  };
};

const shoving =
  (state: RoundState, { setting: { stage } }: Needs) =>
  ({ dt }: Frame): void => {
    const { shove } = state;
    if (Math.abs(shove.x) + Math.abs(shove.y) > 0.05) {
      stage.view?.push(shove.x * dt, shove.y * dt);
      const k = Math.exp(-STEP_BACK * dt);
      state.shove = { x: shove.x * k, y: shove.y * k };
    }
  };

const guiding = (state: RoundState, { setting: { stage }, coming, mark }: Needs) => {
  return ({ t, you }: Frame): void => {
    const { over } = state;
    if (over || !you || !solemn(you)) {
      state.exit = null;
      state.asked = -9;
    } else if (!state.exit && t - state.asked > ASKS) {
      state.asked = t;
      state.exit = wayOut({ ...stage, walks: stage.walks(), names: stage.roads() }, you);
    }
    const place = !over ? (state.exit ?? coming().goal()) : null;
    mark?.show(place, stage.ground);
    lights.close = !over;
    lights.now = [
      ...state.undead,
      ...state.gifts.map(({ x, y }) => ({ x, y, tone: GIFT })),
      ...(place ? [{ ...place, tone: GIFT }] : []),
    ];
  };
};

const groaning =
  (state: RoundState, { setting: { sounds } }: Needs) =>
  ({ dt, t, ready }: Frame): void => {
    const { undead } = state;
    if (undead.length && !state.over && !solemn(me)) dread(undead, t);
    if (undead.length && ready && (state.groans -= dt) < 0) {
      state.groans = 1.4 + Math.random() * 2.6;
      const [near, way] = undead.map((b) => [b, heard(b, me)] as const).sort((a, b) => a[1].far - b[1].far)[0];
      if (way.far < 30) (isDog(near) ? sounds.bark : sounds.groan)(way);
    }
  };

export const framePhases = (state: RoundState, needs: Needs) => ({
  shoots: shooting(state, needs),
  shoves: shoving(state, needs),
  guides: guiding(state, needs),
  groans: groaning(state, needs),
});
