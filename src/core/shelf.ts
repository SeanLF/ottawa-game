export const shelved = <T extends object>(lists: Record<string, T>): Record<string, T> =>
  new Proxy<Record<string, T | string>>(
    Object.fromEntries(Object.entries(lists).map(([key, list]) => [key, JSON.stringify(list)])),
    {
      get: (shelf, key: string) => {
        const held = shelf[key];
        return typeof held === "string" && Object.hasOwn(shelf, key) ? (shelf[key] = JSON.parse(held) as T) : held;
      },
    },
  ) as Record<string, T>;
