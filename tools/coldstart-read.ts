export interface Cold {
  open: number;
  made: { at: number; kind: "async" | "sync"; key: string }[];
  beats: [from: number, long: number][];
  drawn: number[];
  looks: { brightest: number }[];
  shares: [at: number, share: number][];
  shown: number[];
}
export interface Limits {
  stall: number;
  gap: number;
  still: number;
  dark: number;
}
const longest = (all: readonly number[]): number => Math.round(Math.max(0, ...all));
export const stillFor = (shares: Cold["shares"], from: number, to: number): number => {
  let since = from,
    most = 0,
    last = -1;
  for (const [at, share] of shares) {
    if (at > to) break;
    if (share > last) {
      if (at > from) most = Math.max(most, at - Math.max(since, from));
      since = at;
      last = share;
    }
  }
  return Math.round(Math.max(most, to - Math.max(since, from)));
};
export const readCold = (cold: Cold, end: number, dark: number) => {
  const { open, made, beats, drawn, looks, shares, shown } = cold,
    before = made.filter(({ at }) => at < open),
    after = made.filter(({ at }) => at >= open),
    of = (list: Cold["made"], kind: string): number => list.filter((one) => one.kind === kind).length,
    pictures = [open, ...drawn.filter((at) => at > open), end],
    building = before.filter(({ kind }) => kind === "async"),
    full = shares.find(([, share]) => share >= 1)?.[0] ?? open;
  return {
    open: Math.round(open),
    stall: longest(
      beats.filter(([from, long]) => from + long > open).map(([from, long]) => from + long - Math.max(from, open)),
    ),
    gap: longest(pictures.slice(1).map((at, i) => at - pictures[i])),
    still: building.length ? stillFor(shares, building[0].at, full) : 0,
    before: { async: building.length, sync: of(before, "sync") },
    after: { async: of(after, "async"), sync: of(after, "sync") },
    twice: before.length - new Set(before.map(({ key }) => key)).size,
    unseen: before.length - shown.filter((id) => id < before.length).length,
    looks: looks.length,
    black: looks.filter(({ brightest }) => brightest < dark).length,
  };
};
export const wrongCold = (read: ReturnType<typeof readCold>, most: Limits): string[] => [
  ...(read.stall > most.stall ? [`after opening the page stood still for ${read.stall} ms`] : []),
  ...(read.gap > most.gap ? [`after opening no new picture came for ${read.gap} ms`] : []),
  ...(read.still > most.still ? [`the share on the loading screen stood still for ${read.still} ms`] : []),
  ...(read.black || !read.looks ? [`${read.black} of ${read.looks} pictures are black`] : []),
];
