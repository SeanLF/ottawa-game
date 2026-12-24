const TWIN: Record<string, string> = { "127.0.0.1": "localhost", localhost: "127.0.0.1" };
export const aside = (path: string, { protocol, hostname, port, origin }: Pick<Location, "protocol" | "hostname" | "port" | "origin">): string => hostname in TWIN ? `${protocol}//${TWIN[hostname]}:${port}${path}` : `${origin}${path}`;

const ASSET = /(?:src|href)="(\/assets\/[^"]+)"/g, ENTRY = /^\/assets\/index-([\w-]+)\.js$/, SETTLE = 700, FIRST = 8000, LAST = 60000;
export const assets = (html: string): string[] => [...html.matchAll(ASSET)].map(([, path]) => path);
export const buildOf = (paths: Iterable<string>): string => [...paths].map((path) => ENTRY.exec(path)?.[1]).find(Boolean) ?? "dev";
interface Ways { mine: ReadonlySet<string>; ask: () => Promise<string>; reload: () => void; stillHere?: () => void; now?: () => number; settle?: number }
export const upToDate = ({ mine, ask, reload, stillHere, now = () => performance.now(), settle = SETTLE }: Ways) => {
  let busy = false, next = -Infinity, pause = FIRST;
  const stale = async (): Promise<boolean> => assets(await ask()).some((path) => !mine.has(path));
  return async (): Promise<void> => {
    if (busy || now() < next) return;
    busy = true;
    try {
      if (!(await stale())) return;
      await new Promise((done) => { setTimeout(done, settle); });
      if (!(await stale())) return;
      next = now() + pause;
      pause = Math.min(LAST, pause * 2);
      if (stillHere) setTimeout(stillHere, FIRST);
      reload();
    } catch { } finally { busy = false; }
  };
};
