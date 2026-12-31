export interface ConsoleLine {
  type: string;
  text: string;
  url?: string;
}
const NEWS = /\/city\/news(?:$|[?#])/,
  STOCK = /\/models\/kit\/furniture-\d+\.json(?:$|[?#])/,
  STATUS = /status of (\d{3})/,
  GONE = (status: number): boolean => status === 404 || status >= 500;
export const shareOfOneColour = (pixels: Uint8Array, channels: number): number => {
  if (channels < 3) return 1;
  const bins = new Map<number, number>();
  let all = 0;
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4);
    bins.set(key, (bins.get(key) ?? 0) + 1);
    all += 1;
  }
  if (!all) return 1;
  return Math.max(...bins.values()) / all;
};
export const isPictureEmpty = (pixels: Uint8Array, channels: number, limit: number): boolean =>
  shareOfOneColour(pixels, channels) >= limit;
export const blackIn = (seen: readonly { brightest: number }[], limit: number): string => {
  if (!seen.length) return "no picture was drawn";
  const black = seen.filter(({ brightest }) => brightest < limit).length;
  return black ? `${black} of ${seen.length} pictures are black` : "";
};
export const samePixels = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
};
export const consoleError = (line: ConsoleLine): string | null => {
  if (line.type !== "error" && line.type !== "pageerror") return null;
  const status = Number(STATUS.exec(line.text)?.[1] ?? 0);
  if (line.type === "error" && line.url && GONE(status)) {
    if (NEWS.test(line.url)) return null;
    if (STOCK.test(line.url)) return null;
  }
  return line.text || `${line.type} in the console`;
};

export const tabsWrong = (wanted: readonly string[], found: readonly string[]): string =>
  wanted.length === found.length && wanted.every((name, i) => name === found[i])
    ? ""
    : `the menu tabs are ${found.join(", ") || "none"}, expected ${wanted.join(", ")}`;
