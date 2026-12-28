import type { Engine } from "./drive.ts";
import table from "./grip.json" with { type: "json" };

export interface Surface {
  snow: number;
  wet: number;
  ice: boolean;
  glaze?: number;
  speed?: number;
}
const mix = (a: number, b: number, much: number): number => a + (b - a) * Math.min(1, Math.max(0, much));
export const gripOn = ({ snow, wet, ice, glaze = 0, speed = 0 }: Surface): number =>
  ice
    ? table.ice
    : Math.min(
        mix(
          mix(table.dry, table.wet, wet),
          table.floats.hold,
          wet * Math.min(1, Math.max(0, (speed - table.floats.from) / (table.floats.full - table.floats.from))),
        ),
        mix(table.dry, table.snow, snow),
        glaze >= 1 ? table.ice : mix(table.dry, table.ice, glaze),
      );
export const onto = (e: Engine, hold: number): Engine =>
  hold >= 1
    ? e
    : {
        ...e,
        brake: e.brake * hold,
        launch: e.launch * mix(hold, 1, 0.25),
        grip: e.grip * hold ** table.steers,
        slick: 1 - hold,
      };
