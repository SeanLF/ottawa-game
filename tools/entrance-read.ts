export interface Entered {
  go: number;
  drawn: number | null;
  clear: number | null;
  way: number | null;
  floor: number | null;
  inside: number | null;
  bright: number;
  bare: number;
  frames: [at: number, long: number][];
  end: number;
}
export interface Limits {
  bright: number;
  clear: number;
  floor: number;
  bare: number;
  way: number;
  first: number;
  frame: number;
}
export const readEntered = (seen: Entered) => {
  const { go, frames, end } = seen,
    since = (at: number | null, from: number): number => Math.round((at ?? end) - from),
    way = seen.way ?? end;
  return {
    drawn: since(seen.drawn, go),
    clear: since(seen.clear, go),
    way: since(seen.way, go),
    waits: Math.max(0, since(way, seen.clear ?? way)),
    floor: Math.max(0, since(seen.floor, way)),
    bright: Math.round(seen.bright),
    bare: Math.round(seen.bare),
    frame: Math.round(Math.max(0, ...frames.map(([, long]) => long))),
    inside: seen.inside !== null,
  };
};
type Read = ReturnType<typeof readEntered>;
export const wrongEntered = (read: Read, most: Limits): string[] =>
  [
    read.bright > most.bright && `a bright sheet stood behind the door for ${read.bright} ms`,
    read.waits > most.clear && `the door looked open for ${read.waits} ms before he could go in`,
    read.way > most.way && `the way in opened ${read.way} ms after he came`,
    read.floor > most.floor && `the floor behind the door was drawn ${read.floor} ms after the way in opened`,
    read.bare > most.bare && `he stood on a floor that was not drawn for ${read.bare} ms`,
    read.frame > most.frame && `one picture took ${read.frame} ms`,
    !read.inside && "he walked at the door and did not get in",
  ].filter((line) => typeof line === "string");
export const wrongVisits = (first: Read, again: Read, most: Limits): string[] => [
  ...wrongEntered(first, { ...most, way: most.first }).map((line) => `with new shaders: ${line}`),
  ...wrongEntered(again, most),
];
