export const sameAsBefore = (): ((now: readonly unknown[]) => boolean) => {
  let before: readonly unknown[] = [NaN];
  return (now) => {
    const same = now.length === before.length && now.every((one, k) => one === before[k]);
    before = now;
    return same;
  };
};
