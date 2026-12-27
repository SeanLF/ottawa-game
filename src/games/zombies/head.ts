import type { WHAT } from "../../core/happens.ts";
import type { Blow, Part } from "./gun.ts";

type Target = (typeof WHAT.head.kinds)[number];

export const headOf = (part: Part, { by, soft }: Pick<Blow, "by" | "soft">, target: Target | null): Target | null =>
  part === "head" && by === undefined && soft === undefined ? target : null;
