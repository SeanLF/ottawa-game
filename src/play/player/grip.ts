import { MathUtils } from "three";
import { type Lies, lieOf, wheelGripOf } from "../../base/contracts/surfaces.ts";
import type { Engine } from "./drive.ts";

const table = lieOf("road").wheels;

export interface Surface {
  snow: number;
  wet: number;
  ice: boolean;
  glaze?: number;
  speed?: number;
}
export const gripOn = (
  { snow, wet, ice, glaze = 0, speed = 0 }: Surface,
  kind: Lies = ice ? "ice" : "road",
): number => {
  const grip = wheelGripOf(kind);
  if (!grip) return table.dry;
  return ice
    ? grip.ice
    : Math.min(
        MathUtils.lerp(
          MathUtils.lerp(grip.dry, grip.wet, MathUtils.clamp(wet, 0, 1)),
          grip.floats.hold,
          MathUtils.clamp(
            wet * Math.min(1, Math.max(0, (speed - grip.floats.from) / (grip.floats.full - grip.floats.from))),
            0,
            1,
          ),
        ),
        MathUtils.lerp(grip.dry, grip.snow, MathUtils.clamp(snow, 0, 1)),
        glaze >= 1 ? grip.ice : MathUtils.lerp(grip.dry, grip.ice, MathUtils.clamp(glaze, 0, 1)),
      );
};
export const onto = (e: Engine, hold: number): Engine =>
  hold >= 1
    ? e
    : {
        ...e,
        brake: e.brake * hold,
        launch: e.launch * MathUtils.lerp(hold, 1, MathUtils.clamp(0.25, 0, 1)),
        grip: e.grip * hold ** table.steers,
        slick: 1 - hold,
      };
