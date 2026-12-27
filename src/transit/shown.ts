export type When = "both" | "today" | "dream";
/** Is a piece of the railway of today there? None is in the 1890s: src/old/rails.ts lays the tracks of that time. */
export const shown = (when: When, dream: boolean, old: boolean): boolean =>
  !old && (when === "both" || dream === (when === "dream"));
