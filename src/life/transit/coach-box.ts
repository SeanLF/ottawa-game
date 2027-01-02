import type { Box } from "./sight.ts";

export const coachBox = <T extends Box>(kept: Box | undefined, fleet: "bus" | "train", now: T) =>
  Object.assign(kept ?? {}, { model: fleet, flush: true }, now);
