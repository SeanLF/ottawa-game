import type { Body } from "../games/zombies/gun.ts";
import { solemn, shielded } from "../games/places.ts";
import { banks } from "../seats/places.ts";
import { rowOf } from "./clothes.ts";
import type { Folk, Person } from "./folk.ts";

export const SIT_SCALE = 0.72;
export interface Sitter {
  x: number;
  y: number;
  z: number;
  face: number;
  own: number;
  kind: number;
  id: string;
  size: number;
  key: string;
  as?: string;
  child?: boolean;
}
export interface Spared {
  child: boolean;
  spared: boolean;
  solemn: boolean;
  shielded: boolean;
}
export const staysSpared = ({ child, spared, solemn: atGrave, shielded: protected_ }: Spared): boolean =>
  child || spared || atGrave || protected_;
export const seatKey = (bank: string, x: number, y: number, own: number): string =>
  `${bank}:${Math.round(x * 100)}:${Math.round(y * 100)}:${own}`;
const gone = new Map<string, number>();
export const hideSitter = (key: string, until: number): void => {
  gone.set(key, until);
};
export const sitterGone = (key: string, t: number): boolean => (gone.get(key) ?? -Infinity) > t;
export const sitterBody = (s: Sitter): Body & { sitter: Sitter } => ({
  x: s.x,
  y: s.y,
  z: s.z,
  face: s.face,
  size: s.size * SIT_SCALE,
  wide: 1,
  lean: 0.06,
  sitter: s,
});
const seated = (
  name: string,
  raw: Partial<Sitter> & { x: number; y: number; own?: number },
  t: number,
): Sitter | null => {
  if (raw.kind === undefined || !raw.id) return null;
  const key = seatKey(name, raw.x, raw.y, raw.own ?? 0);
  if (sitterGone(key, t)) return null;
  if (
    staysSpared({
      child: raw.child ?? false,
      spared: !!rowOf(raw.id).spared,
      solemn: solemn(raw),
      shielded: shielded(raw),
    })
  )
    return null;
  return { ...(raw as Sitter), key, size: raw.size ?? 1 };
};
export const sitters = (t: number): Sitter[] => {
  const all: Sitter[] = [];
  for (const [name, bank] of banks)
    for (const raw of bank.sat?.() ?? []) {
      const one = seated(name, raw as Partial<Sitter> & { x: number; y: number; own?: number }, t);
      if (one) all.push(one);
    }
  return all;
};
export interface Born extends Body {
  p: Person;
  seat: Sitter;
}
export const liftSitter = (crowd: Pick<Folk, "alight">, seat: Sitter, t: number): Born | null => {
  const p = crowd.alight(seat.id, { x: seat.x, y: seat.y, z: seat.z, face: seat.face }, "sitter");
  if (!p) return null;
  hideSitter(seat.key, t + 60);
  return { ...sitterBody(seat), p, seat };
};
