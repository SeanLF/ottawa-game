import { type Curtain, closed, type Part, step } from "./loading-curtain.ts";

export interface Turn {
  readonly rehearses: boolean;
  readonly opens: readonly string[] | null;
}
const STILL: Turn = { rehearses: false, opens: null };

const turned = (before: Curtain, after: Curtain): Turn => {
  const rehearses = before.phase === "work" && after.phase !== "work",
    opens = before.phase !== "open" && after.phase === "open" ? after.missing : null;
  return rehearses || opens ? { rehearses, opens } : STILL;
};

export const curtaining = (now: number) => {
  let curtain = closed(now);
  return {
    get phase() {
      return curtain.phase;
    },
    get share() {
      return curtain.share;
    },
    shown: (): boolean => curtain.phase === "open",
    close: (at: number): boolean => {
      if (curtain.phase !== "open") return false;
      curtain = closed(at);
      return true;
    },
    advance: (at: number, frame: number, parts: () => readonly Part[]): Turn => {
      if (curtain.phase === "open") return STILL;
      const before = curtain;
      curtain = step(before, at, frame, parts());
      return turned(before, curtain);
    },
  };
};
