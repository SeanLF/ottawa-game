import { keyName } from "./bindings.ts";

const caps: Record<string, string> = {
  ArrowLeft: "←",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowRight: "→",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  Escape: "Esc",
};
export const cap = (k: string) => caps[keyName(k)] ?? keyName(k).replace(/^(Key|Digit)/, "");
