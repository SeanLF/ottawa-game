export interface Line { addEventListener: (name: string, f: (e: { data?: string }) => void) => void; readyState: number; close: () => void }
const TWIN: Record<string, string> = { "127.0.0.1": "localhost", localhost: "127.0.0.1" };
export const aside = (path: string, { protocol, hostname, port, origin }: Pick<Location, "protocol" | "hostname" | "port" | "origin">): string => hostname in TWIN ? `${protocol}//${TWIN[hostname]}:${port}${path}` : `${origin}${path}`;
const AGAIN = 2000, CLOSED = 2;
export const listen = (open: () => Line, reload: () => void, later: (f: () => void, ms: number) => void): void => {
  let mine: string | undefined;
  const call = (): void => {
    const line = open();
    line.addEventListener("fresh", reload);
    line.addEventListener("build", ({ data }) => { if (mine !== undefined && data !== mine) reload(); mine = data; });
    line.addEventListener("error", () => { if (line.readyState === CLOSED) later(call, AGAIN); });
  };
  call();
};
