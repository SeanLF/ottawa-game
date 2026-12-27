export type Fear = "startle" | "fist" | "shield";
export interface Scare {
  act: Fear;
  since: number;
  until: number;
}
export interface Nerves {
  scare: Scare | null;
  calm: Partial<Record<Fear, number>>;
}
const FREE = new Set(["walk", "stand", "talk", "hear", "phone", "lead", "led"]),
  REST: Record<Fear, number> = { startle: 4, shield: 6, fist: 25 };
export const frighten = (
  own: Nerves,
  act: Fear | undefined,
  shown: string,
  flees: boolean,
  t: number,
  long: (act: Fear) => number,
): Nerves => {
  const { scare, calm } = own;
  if (scare && (t < scare.until || (flees && scare.act === "startle"))) return own;
  const rested = scare ? { ...calm, [scare.act]: t + REST[scare.act] } : calm;
  if (act && FREE.has(shown) && t >= (rested[act] ?? 0))
    return { scare: { act, since: t, until: t + long(act) }, calm: rested };
  return scare ? { scare: null, calm: rested } : own;
};
export const posture = (scare: Scare | null, shown: string, flees: boolean): string =>
  !scare ? shown : scare.act === "startle" && flees ? "startle-walk" : scare.act;
