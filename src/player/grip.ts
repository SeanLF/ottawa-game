import { MathUtils } from "three";
import type { Engine } from "./drive.ts";
import table from "./grip.json" with { type: "json" };

export interface Surface {
  snow: number;
  wet: number;
  ice: boolean;
  glaze?: number;
  speed?: number;
}
export const gripOn = ({ snow, wet, ice, glaze = 0, speed = 0 }: Surface): number =>
  ice
    ? table.ice
    : Math.min(
        MathUtils.lerp(
          MathUtils.lerp(table.dry, table.wet, MathUtils.clamp(wet, 0, 1)),
          table.floats.hold,
          MathUtils.clamp(
            wet * Math.min(1, Math.max(0, (speed - table.floats.from) / (table.floats.full - table.floats.from))),
            0,
            1,
          ),
        ),
        MathUtils.lerp(table.dry, table.snow, MathUtils.clamp(snow, 0, 1)),
        glaze >= 1 ? table.ice : MathUtils.lerp(table.dry, table.ice, MathUtils.clamp(glaze, 0, 1)),
      );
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
