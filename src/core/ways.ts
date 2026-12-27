declare const __PUBLIC__: boolean;
/** The page for everybody: plain files, and no server that keeps notes, reports or live buses and planes. `PUBLIC=1` sets it, see vite.open.ts. */
export const PUBLIC = typeof __PUBLIC__ !== "undefined" && __PUBLIC__;
const TILE = /^\/tile\/-?\d+\/-?\d+$/,
  AIR = /^\/air\/-?\d+\/-?\d+$/,
  LIST = /^\/[a-z]+$/;
/** Where the answer to an address of the data server lies as a file. The endings tell the host what it is, and so what it may pack. */
export const plain = (path: string): string =>
  TILE.test(path) ? `${path}.json` : AIR.test(path) ? `${path}.jpg` : LIST.test(path) ? `/data${path}.json` : path;
export const way = (path: string): string => (PUBLIC ? plain(path) : path);
