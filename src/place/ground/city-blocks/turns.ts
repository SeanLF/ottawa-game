type Frame = (work: () => void) => unknown;
export const turns = (frame: Frame, free: () => boolean) => {
  const queue: (() => void)[] = [];
  const next = (): void => {
    queue.shift()?.();
    if (queue.length) frame(next);
  };
  return (): Promise<void> =>
    free()
      ? Promise.resolve()
      : new Promise((go) => {
          queue.push(go);
          if (queue.length === 1) frame(next);
        });
};
