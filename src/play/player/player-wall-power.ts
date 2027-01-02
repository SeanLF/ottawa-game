import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { happen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { deckAt } from "../../place/ground/bridges/bridge-decks.ts";
import { down } from "../../place/ground/underground/index.ts";
import { tiny } from "../character/current-character.ts";
import { over } from "./bridge-levels.ts";
import type { Vehicle, Wish } from "./move.ts";
import type { photography } from "./photo.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { rules as able, powers, through } from "./powers.ts";
import type { seating } from "./seating.ts";
import { small } from "./shrink-state.ts";
import { mayEnter } from "./swim.ts";
import { tripBase } from "./trip.ts";

interface Needs {
  m: Motion;
  ways: Ways;
  photo: ReturnType<typeof photography>;
  sitting: ReturnType<typeof seating>;
  riding: () => Vehicle | null;
  barred: () => boolean;
  drowned: (x: number, y: number) => boolean;
}

export const playerWallPower = (state: PlayerState, needs: Needs) => {
  const { m, ways, photo, sitting, riding, barred, drowned } = needs;
  const { foots } = ways;
  const { coming, height, roof } = ways.land;
  const bolts = (room: Inside | null, ride: Vehicle | null, wish: Wish): void => {
    const { walls: thin } = able;
    if (
      !tiny() ||
      !wish.hurry ||
      room ||
      ride ||
      state.trip ||
      sitting.now ||
      photo.left ||
      state.fling ||
      state.drop ||
      state.aloft ||
      powers.holds ||
      small.led ||
      small.sat !== null ||
      me.lift > 0.5 ||
      state.eye === null ||
      Math.hypot(wish.ahead, wish.side) < 0.5
    )
      return;
    const top = state.eye + me.lift,
      way = m.face,
      walled = (x: number, y: number): boolean =>
        roof(x, y) > over(height(x, y), deckAt(x, y), top, me.lift) && !down(x, y, top),
      meets = (nose: number): boolean => walled(me.x + Math.cos(way) * nose, me.y + Math.sin(way) * nose);
    if (walled(me.x, me.y) || ![0.8, 1.2, 1.6, 2].some(meets)) return;
    const far = through(
      walled,
      (x, y) => ((drowned(x, y) && !mayEnter(riding() === null, barred())) || coming(x, y) ? null : foots(x, y)),
      me,
      way,
    );
    if (far === null) return;
    state.trip = {
      ...tripBase(me, { x: me.x + Math.cos(way) * far, y: me.y + Math.sin(way) * far, lift: 0 }, null, null),
      long: far / thin.pace,
      firm: true,
    };
    happen("power", "wall");
  };
  return bolts;
};
