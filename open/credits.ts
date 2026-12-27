import songs from "../src/sound/music.json" with { type: "json" };

export interface Photo {
  credit: string;
  file: string;
}
/** What only the private page uses. */
const LEFT = /^(?:Street photos: Mapillary|Keyboard suggestions$|What it suggests: SUBTLEXus)/;
/** Songs that play at home only. */
const HOME = new Set(
  Object.values(songs as Record<string, { title: string; home?: true }[]>)
    .flat()
    .filter((s) => s.home)
    .map((s) => s.title),
);
const home = (line: string): boolean =>
  line.includes(", https://archive.org/") && [...HOME].some((title) => line.startsWith(`${title}: `));
const ours = (credit: string): boolean => !credit.includes("Mapillary");
export const open = <T extends Pick<Photo, "credit">>(photos: readonly T[]): T[] =>
  photos.filter((p) => ours(p.credit));
/** The credits of the public page: without what it leaves out, and with every photo it shows and every photo a house was read from. */
export const creditsOf = (text: string, shown: readonly Photo[], read: readonly Pick<Photo, "credit">[]): string => {
  const lines = (all: readonly Pick<Photo, "credit">[]): string =>
    [...new Set(all.map((p) => p.credit))].sort().join("\n");
  return `${text
    .split("\n")
    .filter((l) => !LEFT.test(l) && !home(l))
    .join("\n")
    .trimEnd()}

Photos on shop fronts
${lines(shown)}
Changed: cut out, set straight and made smaller

Houses drawn after photos
${lines(read)}

Signs and symbols
SF Symbols, Copyright (c) Apple Inc., https://developer.apple.com/sf-symbols/
Framework7 Icons 5.0.5, Copyright (c) 2016 Vladimir Kharlampidi (MIT), https://framework7.io/icons/
Fluent System Icons, Copyright (c) 2020 Microsoft Corporation (MIT), https://github.com/microsoft/fluentui-system-icons
Tabler Icons, Copyright (c) 2020-2026 Paweł Kuna (MIT), https://tabler.io/icons
Simple Icons 11.0.0 (CC0), https://simpleicons.org: the logos of PlayStation, Xbox and Nintendo Switch, which belong to their owners and only say which controller is connected
Changed: selected, combined where needed, and scaled to a common optical size
Input Prompts 1.5 by Kenney (CC0), https://kenney.nl/assets/input-prompts: the buttons of the controllers

MIT License (icons)
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
};
