type Builds = () => Promise<unknown>;

export const together = async (...builds: readonly Builds[]): Promise<void> => {
  const ends = await Promise.allSettled(builds.map((build) => build()));
  for (const end of ends) if (end.status === "rejected") throw end.reason;
};

export const inTurn = () => {
  let last: Promise<unknown> = Promise.resolve();
  return {
    next: (build: Builds): Promise<unknown> => {
      const work = last.then(build);
      last = work.catch(() => {});
      return work;
    },
    after: (ends: () => void): void => {
      void last.then(ends);
    },
  };
};
