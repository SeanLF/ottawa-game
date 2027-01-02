import { uni } from "../../base/core/runtime-globals.ts";
import { post } from "../../base/core/toast-queue.ts";
import { glass } from "./drink-state.ts";
import { eats, table } from "./rules.ts";

export const clears = (): void => {
  if (!glass.get().had) return;
  glass.set(eats(glass.get(), uni.uT.value));
  post({ ...table.says.clear, symbol: "drop.fill" });
};
