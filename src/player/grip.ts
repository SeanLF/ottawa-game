import type { Engine } from "./drive.ts";
import { lieOf, type Lies, wheelGripOf } from "../contracts/surfaces.ts";

const table = lieOf("road").wheels;

export interface Surface {
  snow: number;
  wet: number;
  ice: boolean;
  glaze?: number;
  speed?: number;
}
const mix = (a: number, b: number, much: number): number => a + (b - a) * Math.min(1, Math.max(0, much));
export const gripOn = (
  { snow, wet, ice, glaze = 0, speed = 0 }: Surface,
  kind: Lies = ice ? "ice" : "road",
): number => {
  const grip = wheelGripOf(kind);
  if (!grip) return table.dry;
  return ice
    ? grip.ice
    : Math.min(
        mix(
          mix(grip.dry, grip.wet, wet),
          grip.floats.hold,
          wet * Math.min(1, Math.max(0, (speed - grip.floats.from) / (grip.floats.full - grip.floats.from))),
        ),
        mix(grip.dry, grip.snow, snow),
        glaze >= 1 ? grip.ice : mix(grip.dry, grip.ice, glaze),
      );
};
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
