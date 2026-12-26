import songs from "../src/sound/music.json" with { type: "json" };

export interface Photo { credit: string; file: string }
/** What only the private page uses. */
const LEFT = /^(?:Street photos: Mapillary|Planes: adsb\.lol|Words on the keyboard$|What it suggests: SUBTLEXus|Forehand and backhand: )/;
/** Songs that play at home only. */
const HOME = new Set(Object.values(songs as Record<string, { title: string; home?: true }[]>).flat().filter((s) => s.home).map((s) => s.title));
const home = (line: string): boolean => line.includes(", https://archive.org/") && [...HOME].some((title) => line.startsWith(`${title}: `));
const ours = (credit: string): boolean => !credit.includes("Mapillary");
export const open = <T extends Pick<Photo, "credit">>(photos: readonly T[]): T[] => photos.filter((p) => ours(p.credit));
/** The credits of the public page: without what it leaves out, and with every photo it shows and every photo a house was read from. */
export const creditsOf = (text: string, shown: readonly Photo[], read: readonly Pick<Photo, "credit">[]): string => {
  const lines = (all: readonly Pick<Photo, "credit">[]): string => [...new Set(all.map((p) => p.credit))].sort().join("\n");
  return `${text.split("\n").filter((l) => !LEFT.test(l) && !home(l)).join("\n").trimEnd()}

Photos on shop fronts
${lines(shown)}
Changed: cut out, set straight and made smaller

Houses drawn after photos
${lines(read)}

Signs and symbols
Tabler Icons, copyright Paweł Kuna (MIT), https://tabler.io/icons
`;
};
