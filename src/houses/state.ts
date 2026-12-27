export type Form = "deep" | "plain" | "bare";
const DEEP = 75,
  PLAIN = 250,
  SLACK = 20;
export type State = "none" | "making" | "made";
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
export const emptied = <B extends { lots: readonly unknown[] }>(had: B, now: B | undefined): boolean =>
  !now || (now !== had && !now.lots.length);
