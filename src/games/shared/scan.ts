import { input } from "../../core/controls";

const SCAN = { lasts: 9, rests: 3, says: "Look through the walls" };
/** The look through the walls: for some seconds he sees everybody who matters, then it rests. `may` says whether he can now. */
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
