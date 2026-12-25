/** Metres from the edge of a block within which its houses have depth in their windows, and how much farther they keep it. */
const FINE = 75, SLACK = 20;
export type State = "none" | "making" | "made";
/** Whether houses this far away get depth, given the version they have now (null: none yet). */
export const fits = (far: number, fine: boolean | null): boolean => far < FINE + (fine ? SLACK : 0);
/** What is still to come for a block: `lots` houses are drawn there, `read` is the version that stands in the scene (null while the block has not been read), `broken` means that no answer will come any more. */
export const stateOf = (lots: number, read: { far: number; fine: boolean | null } | null, broken: boolean): State => {
  if (!lots) return "none";
  if (read && read.fine !== null && (broken || read.fine === fits(read.far, read.fine))) return "made";
  return broken ? "none" : "making";
};
