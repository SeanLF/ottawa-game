import { hush, note, see } from "../chrome/view";
import { input } from "../core/controls";

const SHOW = 1600,
  AGAIN = 1;
/** Who in a house does something for him when he presses the usual button. The first one that says yes has done it. */
const all = new Set<() => boolean>();
input.on("lift", () => {
  for (const one of all) if (one()) return true;
  return false;
});
/** One who offers something: `step` shows what it is, or nothing, and `drop` ends it. */
export const asking = (does: () => void) => {
  let told: string | null = null,
    said = Infinity;
  const job = (): boolean => {
    if (told === null) return false;
    hush();
    does();
    return true;
  };
  all.add(job);
  return {
    step: (dt: number, says: string | null): void => {
      said += dt;
      if (says === null) {
        if (told !== null && see("told") && see("notice").says === told) hush();
        told = null;
        said = Infinity;
        return;
      }
      if (says === told && said < AGAIN) return;
      told = says;
      said = 0;
      note({ symbol: "", says, action: "arms" }, SHOW);
    },
    drop: (): void => {
      all.delete(job);
    },
  };
};
