import { input } from "../../../base/core/controls.ts";
import { lights } from "../../../interface/hud/beacon-state.ts";
import { clearDanger } from "../../../place/street/street-life/danger-state.ts";
import { hold } from "../../player/held-item.ts";
import type { View } from "..";
import type { marker } from "../objective-marker.ts";
import type { bombs } from "./bombs.ts";
import { falls } from "./game-over.ts";
import type { Weapon } from "./player-weapon.ts";
import type { RoundState } from "./round-state.ts";
import type { tins } from "./supply-crates.ts";
import type { Minds } from "./zombie-minds.ts";
import type { Setting } from "./zombie-row.ts";

interface Needs {
  setting: Setting;
  minds: Minds;
  weapon: () => Weapon;
  lobs: ReturnType<typeof bombs> | null;
  mark: ReturnType<typeof marker> | null;
  lies: ReturnType<typeof tins> | null;
}

export const eyesOf =
  (state: RoundState, { stage }: Setting) =>
  (camera: View["camera"]): void => {
    if (!state.ends?.bitten) return;
    const { high, roll, tilt } = falls(performance.now() / 1000 - state.ends.since),
      { z } = stage.pose();
    camera.position.y = z + (camera.position.y - z) * high;
    camera.rotateX(tilt);
    camera.rotateZ(roll * state.side);
    camera.updateMatrixWorld();
  };

export const roundLeaving =
  (state: RoundState, { setting: { crowd, sounds }, minds, weapon, lobs, mark, lies }: Needs) =>
  (): void => {
    if (state.stopped) return;
    state.stopped = true;
    clearDanger();
    hold.down = false;
    lights.now = [];
    lights.close = false;
    minds.reunite(crowd.people);
    crowd.rule(null);
    weapon().gun?.stow();
    lobs?.stow();
    input.on("throw", () => false);
    mark?.stop();
    lies?.stow();
    sounds.stop();
  };
