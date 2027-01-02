const kept = new Map<string, Promise<unknown>>();
export const once = <T>(name: string, make: () => Promise<T>): Promise<T> => {
  const known = kept.get(name) as Promise<T> | undefined;
  if (known !== undefined) return known;
  const own = make();
  kept.set(name, own);
  own.catch(() => {
    kept.delete(name);
  });
  return own;
};
export const forget = <T>(name: string): Promise<T> | undefined => {
  const known = kept.get(name) as Promise<T> | undefined;
  kept.delete(name);
  return known;
};
