export const firmSlice = <T>(run: Generator<void, T>, until: number): IteratorResult<void, T> => {
  let step = run.next();
  while (!step.done && performance.now() < until) step = run.next();
  return step;
};
