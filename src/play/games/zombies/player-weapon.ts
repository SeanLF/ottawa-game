import { uni } from "../../../base/core/runtime-globals.ts";
import { see } from "../../../base/core/ui-store.ts";
import { world } from "../../../base/core/world-settings.ts";
import { armOf } from "../../../interface/command-wheel/slots.ts";
import { chosen } from "../../character/current-character.ts";
import { type ArmId, isArm } from "../../melee/blades.ts";
import { shielded } from "../protected-places.ts";
import { grazed, mayHit } from "./shot-bystanders.ts";
import { rack } from "./weapon-rack.ts";
import type { Strike } from "./zombie-hits.ts";
import type { Target } from "./zombie-mind.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

const SPARE = 5;

interface Needs {
  setting: Setting;
  minds: Minds;
  hit: Strike;
}

const rackOf = ({ setting: { stage, crowd, sounds }, minds, hit }: Needs) =>
  stage.view &&
  rack<Target>({
    view: stage.view,
    sounds,
    hit,
    others: () =>
      crowd.people
        .filter((p) => {
          const m = minds.mindOf(p);
          return (
            !shielded(p) &&
            m.inside === Infinity &&
            mayHit(m.kind, m.soul.state, { safe: m.safe, pram: crowd.parts.get(p)?.shown === "pram" })
          );
        })
        .map((p) => ({ ...minds.target(p), lean: 0 })),
    past: (from, way, reach) => {
      for (const b of [...crowd.people, ...crowd.dogs()])
        if (minds.isWell(b) && grazed(from, way, b, reach + 2)) minds.mindOf(b).duck = uni.uT.value;
    },
    town: { ground: stage.ground, street: stage.street, buses: stage.above?.buses },
    spare: SPARE,
    wild: true,
  });

export const playerWeapon = (needs: Needs) => {
  const gun = rackOf(needs);
  const dry = (magazines = 0): boolean => {
    const s = gun?.state();
    return (
      !!s &&
      gun?.takes() === true &&
      "spare" in s &&
      s.spare !== undefined &&
      (magazines ? s.spare <= (s.rounds ?? 0) * magazines : s.spare + (s.rounds ?? 0) === 0)
    );
  };
  const low = (): boolean => {
    const s = gun?.state(),
      row = s && gun?.left()[s.id];
    return !!row && row[0] <= row[1];
  };
  const inHand = (): ArmId => {
    const id = see("hand");
    return isArm(id) ? id : armOf("pistol", world.get().style, "zombies", chosen().age);
  };
  gun?.fetch(inHand());
  return { gun, dry, low, inHand };
};
export type Weapon = ReturnType<typeof playerWeapon>;
