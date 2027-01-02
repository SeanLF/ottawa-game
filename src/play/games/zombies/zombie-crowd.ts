import { crowdFrame } from "./crowd-frame.ts";
import { dogOrders } from "./dog-orders.ts";
import type { Horde } from "./horde-entries.ts";
import { personOrders } from "./person-orders.ts";
import type { RoundState } from "./round-state.ts";
import { zombieChase } from "./zombie-chase.ts";
import type { Strike } from "./zombie-hits.ts";
import { zombieHunt } from "./zombie-hunt.ts";
import type { Being } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

interface Needs {
  setting: Setting;
  minds: Minds;
  coming: () => Horde;
  keeps: (t: number) => void;
  first: number;
  hit: Strike;
  wound: (b: Being) => void;
}

export const zombieCrowd = (state: RoundState, needs: Needs): void => {
  const { setting } = needs,
    chase = zombieChase(needs),
    hunt = zombieHunt(state, needs);
  setting.crowd.rule({
    least: setting.rules.least,
    begin: crowdFrame(state, { ...needs, hunt }),
    of: personOrders(state, { ...needs, chase }),
    pet: dogOrders({ ...needs, chase }),
  });
};
