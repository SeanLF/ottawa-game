export const seatKey = (bank: string, x: number, y: number, own: number): string =>
  `${bank}:${Math.round(x * 100)}:${Math.round(y * 100)}:${own}`;
const gone = new Map<string, number>();
export const hideSitter = (key: string, until: number): void => {
  gone.set(key, until);
};
export const sitterGone = (key: string, t: number): boolean => (gone.get(key) ?? -Infinity) > t;
