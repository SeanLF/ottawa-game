import { still } from "../../base/core/runtime-globals.ts";
import { see, show } from "../../base/core/ui-store.ts";
import { handheld } from "../../base/quality/settings.ts";
import { deaf, wakes } from "../../base/sound/audio-context.ts";
import { faultOf } from "../app/fault-reports.ts";
import { live } from "../app/live-city-updates.ts";
import type { curtaining } from "./curtain-control.ts";
import { NEAR } from "./loading-curtain.ts";
import { buildOf } from "./new-build-check.ts";

const MUTE_AFTER = 2500;

export const opening = ({
  curtain,
  sharpness,
  warm,
  picture,
  lacking,
  mine,
}: {
  curtain: Pick<ReturnType<typeof curtaining>, "shown">;
  sharpness: { opened: (clock: number) => void };
  warm: { opened: (now: number) => void };
  picture: { opened: (now: number) => void };
  lacking: (near: number) => readonly string[];
  mine: Set<string>;
}) => {
  const hears = (): void =>
    wakes((yes) => {
      if (see("mute") === yes && (yes || curtain.shown())) show("mute", !yes);
    });
  if (handheld) hears();
  return (now: number, clock: number, missing: readonly string[]): void => {
    sharpness.opened(clock);
    performance.mark("open");
    warm.opened(now);
    if (!handheld) hears();
    window.setTimeout(() => {
      show("mute", deaf());
    }, MUTE_AFTER);
    picture.opened(now);
    if (!missing.length) return;
    const said = `opened without ${[...missing, ...lacking(NEAR)].join(", ")}`;
    console.warn(said);
    if (!still && !navigator.webdriver) void live.send(faultOf(said, buildOf(mine)));
  };
};
