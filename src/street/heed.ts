const HEEDLESS = 0.17;
/** Seconds until whoever holds the wheel or the reins sees him in the road. One driver in six is looking at something else and never does. A horse has eyes of its own: it sees him at once, whatever its driver does. */
export const heeds = (horse: boolean, luck: number, toss: number): number =>
  horse ? 0.1 + toss * 0.2 : luck < HEEDLESS ? Infinity : 0.45 + toss * 0.6;
/** Whether it may go round what stands in its lane: after a shot everybody does, a horse goes round him when he will not move, and so does a driver who has had enough. */
export const rounds = (news: boolean, horse: boolean, him: boolean, tired = false): boolean =>
  news || (him && (horse || tired));
