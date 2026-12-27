export const flight = (deep: number, patience: number, now = () => performance.now()) => {
  let sent: number[] = [];
  return {
    full: (): boolean => {
      sent = sent.filter((at) => now() - at < patience);
      return sent.length >= deep;
    },
    send: (landed: Promise<unknown>): void => {
      const at = now(),
        home = (): void => {
          const k = sent.indexOf(at);
          if (k >= 0) sent.splice(k, 1);
        };
      sent.push(at);
      landed.then(home, home);
    },
  };
};
export const atMost = (work: Promise<unknown>, ms: number): Promise<unknown> =>
  Promise.race([
    work.catch(() => undefined),
    new Promise((done) => {
      setTimeout(done, ms);
    }),
  ]);
