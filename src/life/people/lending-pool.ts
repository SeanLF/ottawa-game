export interface Held {
  at: number;
  there: boolean;
}
export interface Limit {
  most: number;
  rests: number;
}
export const nearest = (all: Iterable<number>, most: number): number =>
  [...all].sort((a, b) => a - b)[most - 1] ?? Infinity;
export const roomIn = (
  held: readonly (readonly [string, Held])[],
  now: number,
  { most, rests }: Limit,
): { gives: string | null } | null => {
  if (held.length < most) return { gives: null };
  const idle = held.filter(([, h]) => h.there && now - h.at > rests);
  return idle.length ? { gives: idle.reduce((a, b) => (b[1].at < a[1].at ? b : a))[0] } : null;
};

export interface User {
  free: () => boolean;
  leave: (done: () => void) => void;
}
export const lender = <T>(make: (id: string) => Promise<T>, free: (id: string) => void, limit: Limit) => {
  const held = new Map<string, Held & { users: User[] }>(),
    uses = new Map<string, number>(),
    done = (id: string): void => {
      const left = (uses.get(id) ?? 1) - 1;
      uses.set(id, left);
      if (left > 0) return;
      uses.delete(id);
      free(id);
    };
  return {
    size: (): number => held.size,
    back: (id: string, user: User): void => {
      const one = held.get(id);
      if (!one?.users.includes(user)) return;
      one.users = one.users.filter((u) => u !== user);
      if (!one.users.length) held.delete(id);
      user.leave(() => done(id));
    },
    wants: (id: string, now: number): void => {
      const one = held.get(id);
      if (one) one.at = now;
    },
    borrow: (id: string, now: number, user: User): Promise<T> | null => {
      const had = held.get(id),
        rows = [...held].map(
          ([name, h]) => [name, { at: h.at, there: h.there && h.users.every((u) => u.free()) }] as const,
        ),
        room = had ? { gives: null } : roomIn(rows, now, limit);
      if (!room) return null;
      if (room.gives !== null) {
        const gone = held.get(room.gives);
        held.delete(room.gives);
        for (const one of gone?.users ?? []) one.leave(() => done(room.gives as string));
      }
      const one = had ?? { at: now, there: false, users: [] };
      one.at = now;
      one.users.push(user);
      held.set(id, one);
      uses.set(id, (uses.get(id) ?? 0) + 1);
      const made = make(id);
      made.then(
        () => {
          one.there = true;
        },
        () => {
          if (held.get(id) !== one) return;
          held.delete(id);
          uses.delete(id);
        },
      );
      return made;
    },
  };
};
