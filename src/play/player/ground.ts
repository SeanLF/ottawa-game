import type { Terrain } from "../../place/ground/city-blocks/terrain.ts";
import { iced } from "../rides/surface-needs.ts";
import { STOREY } from "./bridge-levels.ts";
import rows from "./ground.json" with { type: "json" };

type Ground = Pick<Terrain, "at" | "coming" | "height" | "low" | "wet" | "solid" | "roof">;

interface Layers {
  spiral: (x: number, y: number, z: number) => number | null;
  deck: (x: number, y: number) => number | null;
  ice: (x: number, y: number) => number | null;
  far: (x: number, y: number) => number | null;
  track: (x: number, y: number, z: number) => boolean;
}

interface Body {
  readonly eye: number | null;
  readonly lift: number;
  floats: () => boolean;
}

export const groundChecks = (
  { at, coming, height, low, wet, solid, roof }: Ground,
  { spiral, deck, ice, far, track }: Layers,
  body: Body,
) => ({
  surface: (x: number, y: number, z: number): number => {
    const under = low(x, y),
      step = spiral(x, y, z);
    if (step !== null) return step;
    if (under !== null && z < under + rows.underClearance) return under;
    const ground = height(x, y) ?? body.eye ?? rows.fallbackHeight,
      bridge = deck(x, y),
      top = bridge !== null && z > bridge - STOREY ? Math.max(ground, bridge) : ground,
      pond = body.floats() ? wet(x, y) : ice(x, y);
    return pond === null ? top : Math.max(top, pond);
  },
  dry: (x: number, y: number): boolean =>
    (at(x, y) !== undefined || (!coming(x, y) && far(x, y) !== null)) && !solid(x, y) && roof(x, y) === 0,
  onIce: (x: number, y: number): boolean =>
    track(x, y, body.eye === null ? Infinity : body.eye + body.lift) ||
    iced(ice(x, y), deck(x, y), body.eye === null ? null : body.eye + body.lift),
  drowned: (x: number, y: number): boolean => {
    const pond = wet(x, y);
    if (pond === null) return false;
    const bridge = deck(x, y);
    return bridge === null || body.eye === null || body.eye + body.lift <= bridge - STOREY;
  },
});
