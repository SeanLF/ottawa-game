export const late = <T>(
  name: string,
  making: Promise<T>,
  lab: Record<string, unknown>,
  systems: Map<string, boolean>,
): { now: T | null } => {
  const it: { now: T | null } = { now: null };
  systems.set(name, false);
  making
    .then((made) => {
      it.now = made;
      lab[name] = made;
    })
    .catch((e) => {
      console.warn("no", name, String(e));
    })
    .finally(() => systems.set(name, true));
  return it;
};
export const demand = <T>(name: string, make: () => Promise<T>, lab: Record<string, unknown>, again: number) => {
  const it = {
    now: null as T | null,
    asked: false,
    ask: (): Promise<void> => {
      if (it.asked) return Promise.resolve();
      it.asked = true;
      return make().then(
        (made) => {
          it.now = made;
          lab[name] = made;
        },
        (e: unknown) => {
          console.warn("no", name, String(e));
          setTimeout(() => {
            it.asked = false;
          }, again);
        },
      );
    },
  };
  return it;
};
export const afterwards = <T>(
  name: string,
  make: () => Promise<T>,
  opened: () => Promise<void>,
  lab: Record<string, unknown>,
): { now: T | null } => {
  const it: { now: T | null } = { now: null };
  opened()
    .then(make)
    .then((made) => {
      it.now = made;
      lab[name] = made;
    })
    .catch((e) => {
      console.warn("no", name, String(e));
    });
  return it;
};
