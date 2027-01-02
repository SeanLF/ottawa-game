export const retiring = (frames: number) => {
  let frame = 0,
    waiting: { at: number; end: () => void }[] = [];
  return {
    later: (end: () => void): void => {
      waiting.push({ at: frame + frames, end });
    },
    next: (): void => {
      frame += 1;
      const due = waiting.filter(({ at }) => at <= frame);
      if (!due.length) return;
      waiting = waiting.filter(({ at }) => at > frame);
      for (const { end } of due) end();
    },
  };
};
