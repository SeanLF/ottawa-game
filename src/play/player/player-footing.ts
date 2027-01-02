import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { stairAt } from "../../place/ground/stairs/index.ts";
import { spiralAt } from "../../place/ground/stairs/spiral-stairs.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import type { Footing as FallFooting } from "./fall-detection.ts";
import type { photography } from "./photo.ts";
import { ABOVE } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { STEP } from "./treads.ts";

interface Needs {
  ways: Ways;
  photo: ReturnType<typeof photography>;
  indoors: () => Inside | null;
  floats: () => boolean;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
  rest: () => number;
  floor: (room: Inside | null) => number;
}

export const playerFooting = (state: PlayerState, needs: Needs) => {
  const { ways, photo, indoors, floats, barred, drowned, rest, floor } = needs;
  const { land } = ways;
  const { wet } = land;
  const footingAt = (): FallFooting | null => {
    if (state.eye === null || photo.left || state.trip || jet.now || indoors() || offered.carried || floats())
      return null;
    const { x, y, lift } = me,
      z = state.eye + lift,
      pond = barred() ? wet(x, y) : null,
      roof = rest(),
      overWater = pond !== null && roof === 0 && drowned(x, y);
    if (overWater && z <= pond + ABOVE + 0.1) {
      const kind = land.waterKind(x, y);
      return kind ? { z: pond, on: kind } : null;
    }
    if (state.aloft || state.fall !== 0 || lift > roof + STEP.down) return { z, on: null, overWater };
    const ground = floor(null);
    if (z > ground + roof + STEP.down) return { z, on: null, overWater };
    const step = roof ? null : (spiralAt(x, y, z) ?? (past(x, y) ? null : stairAt(x, y)));
    return { z, on: roof ? "roof" : step !== null && step === ground ? "stairs" : "ground" };
  };
  return footingAt;
};
