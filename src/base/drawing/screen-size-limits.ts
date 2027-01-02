import { phone } from "../quality/settings.ts";

export interface Rule {
  lines: number;
  least?: number;
}
export const linesOf = (inner: number, share: number, small: boolean): number =>
  small ? inner * share : Number.POSITIVE_INFINITY;
export const shareOf = ({ lines, least = 0 }: Rule, high: number): number => Math.min(1, Math.max(least, high / lines));
const HALF_ANGLE = (34 * Math.PI) / 180;
export const LEAST_EDGE = 0.5;
export const edgeOn = (metres: number, away: number, lines: number): number =>
  (metres * lines) / (2 * Math.tan(HALF_ANGLE) * away);
export const thinnest = (asked: number, edge: number, lines: number): number =>
  Math.max(asked, (edge * 2 * Math.tan(HALF_ANGLE)) / lines);
let high = Number.POSITIVE_INFINITY;
export const drawnHigh = (): number => high;
export const draws = (inner: number, share: number): void => {
  high = linesOf(inner, share, phone);
};
