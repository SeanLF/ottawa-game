import { me } from "../../base/core/runtime-globals.ts";
import type { buildings } from "../../place/buildings/interiors/hall-streaming.ts";
import * as justice from "../../place/buildings/interiors/justice.ts";
import type { Stand } from "../../place/buildings/interiors/rooms.ts";
import type { Placement } from "../../play/player/arrival.ts";
import type { player } from "../../play/player/player.ts";
import { cover } from "../loading-screen/index.ts";
import type { curtaining } from "./curtain-control.ts";

const LONG = 500;

export const travelling = ({
  curtain,
  picture,
  sharpness,
  townAt,
  walker,
  indoor,
}: {
  curtain: Pick<ReturnType<typeof curtaining>, "shown" | "close">;
  picture: { paint: () => void; shot: () => HTMLCanvasElement; covered: () => void };
  sharpness: { covered: () => void };
  townAt: (x: number, y: number) => boolean;
  walker: Pick<ReturnType<typeof player>, "leave" | "put" | "turn">;
  indoor: () => ReturnType<typeof buildings> | null;
}) => {
  const hide = (to: { x: number; y: number }): void => {
    if (!curtain.shown()) return;
    picture.paint();
    cover.close(picture.shot(), to);
    curtain.close(performance.now());
    sharpness.covered();
    picture.covered();
  };
  return {
    leave: (x: number, y: number, down = true, more: Placement = {}, cut = false): void => {
      if (!cut && curtain.shown() && (Math.hypot(x - me.x, y - me.y) < LONG || townAt(x, y))) {
        walker.leave(x, y, down, more);
        return;
      }
      if (!cut) hide({ x, y });
      me.indoors = null;
      walker.put(x, y, { ...more, lift: more.lift ?? (down ? 0 : me.lift) });
    },
    arrive: (to: Stand): void => {
      const { x, y } = justice.stepsOf(to.hall) ?? to;
      hide({ x, y });
      me.indoors = null;
      walker.put(x, y, {
        then: () => {
          indoor()?.admit(to);
          if (to.look !== null) walker.turn(to.look);
        },
      });
    },
  };
};
