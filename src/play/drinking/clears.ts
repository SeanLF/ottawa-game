import { uni } from "../../base/core/core.ts";
import { post } from "../../base/core/toasts.ts";
import { eats, table } from "./rules.ts";
import { glass } from "./state.ts";

export const clears = (): void => {
  if (!glass.get().had) return;
  glass.set(eats(glass.get(), uni.uT.value));
  post({ ...table.says.clear, symbol: "drop.fill" });
};
