import { WorkerPool } from "three/addons/utils/WorkerPool.js";

export const resting = (
  workers: number,
  hire: () => Worker,
  rest: number,
  lost: (message: string | undefined) => string,
) => {
  const crew = (): WorkerPool => {
    const made = new WorkerPool(workers);
    made.setWorkerCreator(() => {
      const w = hire();
      w.addEventListener("error", (e) => {
        broken = true;
        w.dispatchEvent(new MessageEvent("message", { data: lost(e.message) }));
      });
      return w;
    });
    return made;
  };
  const cut = new Set<(none: null) => void>();
  let pool = crew(),
    busy = 0,
    broken = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  const end = (): void => {
    const old = pool;
    pool = crew();
    broken = false;
    old.dispose();
  };
  globalThis.addEventListener?.("pagehide", () => {
    end();
    for (const none of cut) none(null);
  });
  return async <A>(message: unknown, transfer?: Transferable[]): Promise<A | null> => {
    clearTimeout(timer);
    busy += 1;
    const gone = Promise.withResolvers<null>();
    cut.add(gone.resolve);
    try {
      const said = await Promise.race([pool.postMessage(message, transfer) as Promise<MessageEvent<A>>, gone.promise]);
      return said && said.data;
    } catch (e) {
      broken = true;
      throw e;
    } finally {
      cut.delete(gone.resolve);
      busy -= 1;
      if (!busy && broken) end();
      else if (!busy) timer = setTimeout(end, rest);
    }
  };
};
