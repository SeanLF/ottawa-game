const HEEDLESS = 0.17;
export const heeds = (horse: boolean, luck: number, toss: number): number =>
  horse ? 0.1 + toss * 0.2 : luck < HEEDLESS ? Infinity : 0.45 + toss * 0.6;
export const rounds = (news: boolean, horse: boolean, him: boolean, tired = false): boolean =>
  news || (him && (horse || tired));
