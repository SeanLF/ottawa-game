const TWIN: Record<string, string> = { "127.0.0.1": "localhost", localhost: "127.0.0.1" };
export const aside = (path: string, { protocol, hostname, port, origin }: Pick<Location, "protocol" | "hostname" | "port" | "origin">): string => hostname in TWIN ? `${protocol}//${TWIN[hostname]}:${port}${path}` : `${origin}${path}`;

const ASSET = /(?:src|href)="(\/assets\/[^"]+)"/g, SETTLE = 700, PATIENCE = 15000;
export const assets = (html: string): string[] => [...html.matchAll(ASSET)].map(([, path]) => path);
interface Ways { mine: ReadonlySet<string>; ask: () => Promise<string>; reload: () => void; now?: () => number; settle?: number }
export const upToDate = ({ mine, ask, reload, now = () => performance.now(), settle = SETTLE }: Ways) => {
  let busy = false, tried = -Infinity;
  const stale = async (): Promise<boolean> => assets(await ask()).some((path) => !mine.has(path));
  return async (): Promise<void> => {
    if (busy || now() - tried < PATIENCE) return;
    busy = true;
    try {
      if (!(await stale())) return;
      await new Promise((done) => { setTimeout(done, settle); });
      if (!(await stale())) return;
      tried = now();
      reload();
    } catch { } finally { busy = false; }
  };
};
