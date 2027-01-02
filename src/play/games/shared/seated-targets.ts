import { rowOf } from "../../../life/people/clothes.ts";
import type { Folk } from "../../../life/people/crowd.ts";
import type { Person } from "../../../life/people/person.ts";
import { hideSitter, seatKey, sitterGone } from "../../../place/street/sitting/hidden-sitters.ts";
import { banks } from "../../../place/street/sitting/seat-registry.ts";
import { shielded, solemn } from "../protected-places.ts";
import type { Body } from "../zombies/gun-state.ts";

const SIT_SCALE = 0.72;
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
