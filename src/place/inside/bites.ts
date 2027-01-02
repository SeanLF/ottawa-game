export const atOnce = <T>(work: Generator<unknown, T>): T => {
  while (true) {
    const { done, value } = work.next();
    if (done) return value;
  }
};
