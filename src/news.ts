export interface Line { addEventListener: (name: string, f: (e: { data?: string }) => void) => void; readyState: number; close: () => void }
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
