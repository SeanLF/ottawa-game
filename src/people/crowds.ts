interface Ends {
  ends: () => void;
}
interface Kept {
  made: Promise<Ends>;
  now: Ends | null;
}
export const crowdsIn = <S extends object>() => {
  const all = new WeakMap<S, Map<string, Kept>>();
  return {
    of: <T extends Ends>(scene: S, sort: string, make: () => Promise<T>): Promise<T> => {
      const mine = all.get(scene) ?? new Map<string, Kept>(),
        had = mine.get(sort);
      if (had) return had.made as Promise<T>;
      const made = make(),
        one: Kept = { made, now: null };
      all.set(scene, mine.set(sort, one));
      made.then(
        (now) => {
          one.now = now;
        },
        () => {
          if (mine.get(sort) === one) mine.delete(sort);
        },
      );
      return made;
    },
    end: (scene: S): void => {
      for (const { made, now } of all.get(scene)?.values() ?? [])
        if (now) now.ends();
        else
          made.then(
            (one) => one.ends(),
            () => {},
          );
      all.delete(scene);
    },
  };
};
export const crowds = crowdsIn<object>();
