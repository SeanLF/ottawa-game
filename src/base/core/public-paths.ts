declare const __PUBLIC__: boolean;
export const PUBLIC = typeof __PUBLIC__ !== "undefined" && __PUBLIC__;
const TILE = /^\/tile\/-?\d+\/-?\d+$/,
  AIR = /^\/air\/-?\d+\/-?\d+$/,
  LIST = /^\/[a-z]+$/;
export const plain = (path: string): string =>
  TILE.test(path) ? `${path}.json` : AIR.test(path) ? `${path}.jpg` : LIST.test(path) ? `/data${path}.json` : path;
export const way = (path: string): string => (PUBLIC ? plain(path) : path);
