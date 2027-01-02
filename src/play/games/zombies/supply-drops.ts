import { uni } from "../../../base/core/runtime-globals.ts";
import type { Person } from "../../../life/people/person.ts";
import { kit } from "../../shops/owned-items.ts";
import type { Spot } from "..";
import { distance } from "../protected-places.ts";
import { gives } from "./drops.ts";
import type { Weapon } from "./player-weapon.ts";
import { carries, type RoundState } from "./round-state.ts";
import type { Tin, tins } from "./supply-crates.ts";
import { runs } from "./zombie-ai.ts";
import type { Being } from "./zombie-mind.ts";
import type { Setting } from "./zombie-row.ts";

const LOWGIVES = 0.5;

interface Needs {
  setting: Setting;
  lies: ReturnType<typeof tins> | null;
  weapon: () => Weapon;
}

const found = (state: RoundState, t: number, says: string): void => {
  Object.assign(state.found, { t, says });
};

const dropping =
  (state: RoundState, { setting: { stage, rules }, lies, weapon }: Needs) =>
  (b: Being | Person, big: boolean): void => {
    const t = uni.uT.value,
      { gun, dry } = weapon(),
      gift = gives(
        {
          grown: true,
          big,
          missing: state.bitten,
          takes: gun?.takes() ?? false,
          dry: state.dry,
          row: runs(state.run, t),
          lot: Math.random(),
          which: Math.random(),
        },
        dry(1) ? LOWGIVES : rules.gives,
      ),
      z = stage.ground(b.x, b.y);
    state.dry = gift ? 0 : state.dry + 1;
    if (gift && z !== null)
      state.gifts = [...state.gifts, { x: b.x, y: b.y, z, since: t, gift, turn: Math.random() * 6.28 }].slice(
        -(lies?.most ?? 1),
      );
  };

const picking = (state: RoundState, { setting: { rules, sounds }, lies, weapon }: Needs) => {
  const leaves = ({ x, y, gift }: Tin, you: Spot | null, gun: Weapon["gun"]): boolean =>
    !you ||
    !!state.over ||
    Math.hypot(x - you.x, y - you.y) > rules.picks ||
    (gift === "heart" ? state.bitten < 1 : !gun?.takes());
  const takes = ({ gift }: Tin, t: number, gun: Weapon["gun"]): void => {
    if (gift === "heart") state.bitten -= 1;
    else {
      gun?.gives();
      carries(state, 1);
    }
    sounds.gains();
    found(state, t, gift === "heart" ? "You found a heart." : "You found rounds for every gun.");
  };
  return (t: number, you: Spot | null): void => {
    const { gun } = weapon();
    state.gifts = state.gifts.filter((tin) => {
      if (t - tin.since > rules.stays) return false;
      if (leaves(tin, you, gun)) return true;
      takes(tin, t, gun);
      return false;
    });
    lies?.show(state.gifts, t);
  };
};

export const supplyDrops = (state: RoundState, needs: Needs) => {
  const { setting, lies, weapon } = needs,
    { stage, rules, sounds } = setting;
  const restocks = (t: number, up: boolean): void => {
    const { gun, dry } = weapon();
    if (up && state.undead.length && gun && dry() && kit.rounds()) {
      gun.gives();
      sounds.gains();
      found(state, t, "You opened your box of rounds.");
    }
  };
  const reaches = (t: number, you: Spot | null): void => {
    if (state.supply && you && !state.over && distance(state.supply, you) <= rules.picks) {
      state.bitten = Math.max(0, state.bitten - 1);
      weapon().gun?.gives();
      carries(state, 2);
      sounds.gains();
      found(state, t, "You found supplies.");
      state.supply = null;
    }
    if (state.supply && !state.over) {
      const { x, y } = state.supply,
        z = stage.ground(x, y),
        since = Math.max(state.stockedAt, t - rules.stays / 2);
      lies?.show([...state.gifts, { x, y, z, since, gift: "supplies", turn: 0 }], t);
    }
  };
  return { leaves: dropping(state, needs), picks: picking(state, needs), restocks, reaches };
};
export type Drops = ReturnType<typeof supplyDrops>;
