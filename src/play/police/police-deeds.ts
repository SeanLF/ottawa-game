import { uni } from "../../base/core/runtime-globals.ts";
import type { wanted } from "./law-enforcement.ts";
import { oath } from "./officer-costume.ts";
import { minded } from "./stealable-things.ts";

interface Needs {
  law: ReturnType<typeof wanted>;
  lesson: { readonly on: boolean };
}

const BROKE = 30,
  ACCIDENTS = new Set(["ran", "knocked", "killed", "bump", "crowd"]);

export const policeDeeds = ({ law, lesson }: Needs) => {
  let broke = -99;
  const did = (...deed: Parameters<typeof law.did>): void => {
    if (minded() && !(lesson.on && ACCIDENTS.has(deed[0])) && (deed[0] === "memorial" || !oath())) law.did(...deed);
  };
  const broken = (deed: "sign" | "lamp" | "signal" | "fence" | "thing" | "mailbox" | "window" | "vehicle"): void => {
    const t = uni.uT.value;
    if (oath()) return;
    if (t - broke > BROKE) {
      broke = t;
      law.did(deed, false);
    } else law.notes(deed);
  };
  return { did, broken };
};
