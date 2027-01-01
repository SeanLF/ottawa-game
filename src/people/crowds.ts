interface Ends {
  ends: () => void;
}
interface Kept {
  made: Promise<Ends>;
  now: Ends | null;
  guests: number;
  left: boolean;
}
const ends = ({ made, now }: Kept): void => {
  if (now) now.ends();
  else
    made.then(
      (one) => one.ends(),
      () => {},
    );
};
export const crowdsIn = <S extends object>() => {
  const all = new WeakMap<S, Map<string, Kept>>();
  return {
    of: <T extends Ends>(scene: S, sort: string, make: () => Promise<T>): Promise<T> => {
      const mine = all.get(scene) ?? new Map<string, Kept>(),
        had = mine.get(sort);
      if (had) {
        had.left = false;
        return had.made as Promise<T>;
      }
      const made = make(),
        one: Kept = { made, now: null, guests: 0, left: false };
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
    holds: (scene: S, sort: string): (() => void) => {
      const mine = all.get(scene),
        one = mine?.get(sort);
      if (!mine || !one) return () => {};
      let held = true;
      one.guests += 1;
      return () => {
        if (!held) return;
        held = false;
        one.guests -= 1;
        if (one.guests || !one.left) return;
        mine.delete(sort);
        ends(one);
      };
    },
    end: (scene: S): void => {
      const mine = all.get(scene);
      for (const [sort, one] of [...(mine ?? [])]) {
        one.left = true;
        if (one.guests) continue;
        mine?.delete(sort);
        ends(one);
      }
    },
  };
};
export const crowds = crowdsIn<object>();
