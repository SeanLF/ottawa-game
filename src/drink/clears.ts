import { post } from "../chrome/toasts.ts";
import { uni } from "../core/core";
import { eats, table } from "./rules.ts";
import { glass } from "./state.ts";

/** He drank water or ate something from a shop. */
export const clears = (): void => {
  if (!glass.get().had) return;
  glass.set(eats(glass.get(), uni.uT.value));
  post({ ...table.says.clear, symbol: "drop.fill" });
};
