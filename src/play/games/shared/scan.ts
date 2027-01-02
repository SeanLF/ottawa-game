import { input } from "../../../base/core/controls.ts";

const SCAN = { lasts: 9, rests: 3, says: "Look through the walls" };
export const scan = (now: () => number, may: () => boolean) => {
  let at = -Infinity;
  const ready = (): boolean => may() && now() - at >= SCAN.lasts + SCAN.rests;
  input.on("scan", () => {
    if (!ready()) return false;
    at = now();
    return true;
  });
  return {
    on: (): boolean => now() - at < SCAN.lasts,
    keys: (): { action: string; says: string }[] => (ready() ? [{ action: "scan", says: SCAN.says }] : []),
  };
};
