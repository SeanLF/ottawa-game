import { input } from "../../../base/core/controls.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { solemn } from "../protected-places.ts";
import { waveOver } from "./game-over.ts";
import type { Horde } from "./horde-entries.ts";
import type { Weapon } from "./player-weapon.ts";
import type { RoundState } from "./round-state.ts";

const FOUND = 2.2,
  TELLS = 5,
  SAYS = 5,
  HELLO = 9;
const HINT = {
  mouse: "The right mouse button aims, the left one fires, G throws a grenade.",
  touch: "Tap to fire.",
  pad: "{aim} aims, {fire} fires, {throw} throws a grenade.",
} as const;

interface Needs {
  coming: () => Horde;
  weapon: () => Weapon;
}

const waveLine = (state: RoundState, { coming }: Needs, t: number): string => {
  const at = coming().state();
  if (!at) return "";
  if (at.phase === "rests") return t - at.since > SAYS ? "" : waveOver(at.wave, state.last);
  return at.wave ? (t - at.since < SAYS ? at.says : "") : t - at.since < HELLO ? `Wave 1. ${HINT[input.device()]}` : "";
};

const ammoLine = (state: RoundState, { weapon }: Needs, t: number): string | null => {
  const { dry, low: lowNow } = weapon(),
    low = dry(0) || lowNow();
  if (low && !state.wasShort) state.short = t;
  state.wasShort = low;
  if (dry()) return "Out of rounds. Change weapon, or go to a green dot on the map.";
  return low && t - state.short < SAYS ? "Low on rounds. Green dots on the map have more." : null;
};

const place = ({ exit }: RoundState): string =>
  exit ? `No zombies at the memorial. Go to ${exit.name}.` : "No zombies at the memorial.";

export const statusLine =
  (state: RoundState, needs: Needs) =>
  (t: number): string => {
    if (state.over) return "";
    if (t - state.wrong < TELLS) return "You shot a passer-by. People are running from you.";
    if (t - state.found.t < FOUND) return state.found.says;
    return ammoLine(state, needs, t) ?? (solemn(me) ? place(state) : waveLine(state, needs, t));
  };
