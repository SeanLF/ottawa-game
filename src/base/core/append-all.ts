export const joined = <T>(all: T[], ...more: (Iterable<T> | undefined)[]): T[] => {
  for (const l of more) if (l) for (const p of l) all.push(p);
  return all;
};
