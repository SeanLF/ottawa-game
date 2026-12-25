import icons from "./icons.json" with { type: "json" };

/** Free pictures for the public page, under the names of the Apple symbols they stand for: Tabler Icons (MIT), and the parts of a controller drawn here. */
const KEY = /^([lrz][lrbt12]?)\.button\.rounded(top|bottom)\.horizontal(\.fill)?$/, STICK = /^([lr])\.joystick(\.press\.down)?$/, CROSS = /^dpad(?:\.(up|right|down|left)\.filled)?$/, /** A sign in a full circle: the one in a ring, cut out. */ ROUND = /^(.+\.circle)\.fill$/;
const LINES = 'fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"', SOLID = 'fill="#000"', TURN = { up: 0, right: 90, down: 180, left: 270 };
const word = (says: string, size: number, more = ""): string => `<text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-weight="700" font-size="${size}" ${more}>${says.toUpperCase()}</text>`;
const drawing = (name: string): string | null => {
  const [, key, side, full] = KEY.exec(name) ?? [], [stick, hand, down] = STICK.exec(name) ?? [], [cross, arm] = CROSS.exec(name) ?? [];
  if (key) {
    const box = side === "top" ? "M2 18V11a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v7z" : "M2 6h20v7a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5z";
    return full ? `<mask id="m"><path d="${box}" fill="#fff" stroke="#fff" stroke-width="2"/>${word(key, 9)}</mask><path d="M0 0h24v24H0z" ${SOLID} mask="url(#m)"/>` : `<path d="${box}" ${LINES}/>${word(key, 9)}`;
  }
  if (stick) return `<circle cx="12" cy="12" r="10" ${LINES}/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#000"/>${word(hand, 8)}${down ? `<path d="M9.5 .5h5L12 3.5z" ${SOLID}/>` : ""}`;
  if (cross) return `<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" ${LINES}/>${arm ? `<path d="M9 2h6v7l-3 3-3-3z" ${SOLID} transform="rotate(${TURN[arm as keyof typeof TURN]} 12 12)"/>` : ""}`;
  const all = icons as Record<string, string[]>, [how, inner] = all[name] ?? [], [, line] = all[ROUND.exec(name)?.[1] ?? ""] ?? [];
  if (!inner && line) return `<mask id="m"><circle cx="12" cy="12" r="10" fill="#fff"/><g ${LINES}>${line.slice(line.indexOf("/>") + 2)}</g></mask><path d="M0 0h24v24H0z" ${SOLID} mask="url(#m)"/>`;
  return inner ? `<g ${how === "f" ? SOLID : LINES}>${inner}</g>` : null;
};
export const isDrawn = (name: string): boolean => drawing(name) !== null;
const kept = new Map<string, string>();
export const pictureOf = (name: string): string => {
  const had = kept.get(name), made = had ?? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${drawing(name) ?? ""}</svg>`)}`;
  if (had === undefined) kept.set(name, made);
  return made;
};
