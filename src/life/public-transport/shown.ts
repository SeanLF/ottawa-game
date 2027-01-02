export type When = "both" | "today" | "dream";
export const shown = (when: When, dream: boolean, old: boolean): boolean =>
  !old && (when === "both" || dream === (when === "dream"));
