/** How a block of houses is built: with depth in its windows and all ornament, without them, or as bare walls, panes and roofs. */
export type Form = "deep" | "plain" | "bare";
/** Metres from the edge of a block to which a form reaches, and how much farther houses keep the one they have. */
const DEEP = 75,
  PLAIN = 250,
  SLACK = 20;
export type State = "none" | "making" | "made";
/** The form for houses this far away, given the one they have now (null: none yet). */
const ORDER: readonly Form[] = ["deep", "plain", "bare"];
export const fits = (far: number, form: Form | null, most: Form = "deep"): Form => {
  const raw: Form =
    far < DEEP + (form === "deep" ? SLACK : 0)
      ? "deep"
      : far < PLAIN + (form === "bare" || form === null ? 0 : SLACK)
        ? "plain"
        : "bare";
  return ORDER.indexOf(raw) < ORDER.indexOf(most) ? most : raw;
};
/** What is still to come for a block: `lots` houses are drawn there, `read` is the version that stands in the scene (null while the block has not been read), `broken` means that no answer will come any more. */
export const stateOf = (
  lots: number,
  read: { far: number; form: Form | null } | null,
  broken: boolean,
  most: Form = "deep",
): State => {
  if (!lots) return "none";
  if (read && read.form !== null && (broken || read.form === fits(read.far, read.form, most))) return "made";
  return broken ? "none" : "making";
};
/** Do the houses of a block have to go: the block itself is gone, or another version of the city stands there and has none? One that has some replaces them when they are ready. */
export const emptied = <B extends { lots: readonly unknown[] }>(had: B, now: B | undefined): boolean =>
  !now || (now !== had && !now.lots.length);
