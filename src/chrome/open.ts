import { buttonOf } from "./buttons.ts";
import icons from "./icons.json" with { type: "json" };

/** MIT artwork under the symbol names used by the page. Each row names its set and source glyph; its box centres open artwork at a common optical size. The parts of a controller are in buttons.ts. */
const drawing = (name: string): string | null => {
  const icon = (icons as Record<string, { viewBox: string; body: string }>)[name];
  return icon ? `<svg width="24" height="24" viewBox="${icon.viewBox}">${icon.body}</svg>` : buttonOf(name.replace(/\.horizontal\.fill$/, ".horizontal"));
};
export const isDrawn = (name: string): boolean => drawing(name) !== null;
const kept = new Map<string, string>();
const framed = (key: string, body: string): string => { const had = kept.get(key), made = had ?? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}`; if (had === undefined) kept.set(key, made); return made; };
export const pictureOf = (name: string): string => framed(name, drawing(name) ?? "");
/** A button of the controller, at home and on the public page. */
export const buttonPicture = (name: string): string => framed(`button ${name}`, buttonOf(name) ?? drawing(name) ?? "");
