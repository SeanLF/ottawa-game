import type { sounds } from "../../base/sound/synth.ts";

type Player = ReturnType<typeof sounds>;

export const playedRadio = ({ play, rush, tone }: Pick<Player, "play" | "rush" | "tone">): void => {
  play((c) => {
    rush(c, 0.16, 0.12, 2600, 2200, undefined, 0, "bandpass");
    tone(c, 0.1, 0.1, 1150, 1150, "square", undefined, 0.1);
    rush(c, 0.12, 0.5, 2100, 1700, undefined, 0.2, "bandpass");
  });
};
