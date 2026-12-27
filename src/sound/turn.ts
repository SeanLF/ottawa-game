/** Who speaks next: one at a time, the newest first in line only when the line is full, because what happened long ago is no news. */
export interface Line {
  waits: readonly string[];
  until: number;
}
export const EMPTY: Line = { waits: [], until: 0 };
export const joins = ({ waits, until }: Line, id: string, most: number): Line => ({
  waits: waits.includes(id) ? waits : [...waits, id].slice(-most),
  until,
});
export const next = ({ waits, until }: Line, now: number): string | null => (now >= until ? (waits[0] ?? null) : null);
export const speaks = ({ waits }: Line, id: string, until: number): Line => ({
  waits: waits.filter((w) => w !== id),
  until,
});
