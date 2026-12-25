export interface Eye { x: number; y: number; look: number; tilt: number; lift: number; indoors: number | null }
export interface Scene { dream: boolean; month: number; hour: number; camera?: string }
const PLACE = ["dream", "month", "season", "hour", "now", "x", "y", "look", "lift", "tilt", "indoors", "camera"];
const round = (v: number, by: number): number => Math.round(v * by) / by || 0;
/** The words after the question mark that open the page at this spot, with this view, month and hour. */
export const addressOf = ({ x, y, look, tilt, lift, indoors }: Eye, { dream, month, hour, camera }: Scene): string => {
  const all = { dream: dream ? 1 : 0, month, hour: round(hour, 100), x: round(x, 100), y: round(y, 100), look: round(Math.atan2(Math.sin(look), Math.cos(look)), 1000), lift: round(lift, 100), tilt: round(tilt, 1000), ...(indoors !== null && { indoors }), ...(camera && { camera }) };
  return String(new URLSearchParams(Object.entries(all).map(([k, v]) => [k, String(v)])));
};
/** The same address without the spot: a page that has arrived must not jump back there at its next reload. */
export const arrived = (search: string): string | null => {
  const rest = new URLSearchParams(search);
  if (!PLACE.some((k) => rest.has(k))) return null;
  for (const k of PLACE) rest.delete(k);
  return rest.size ? `?${rest}` : "";
};
