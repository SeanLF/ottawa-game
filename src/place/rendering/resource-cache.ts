export const owned = <Key extends object, Resource extends { dispose: () => void }>() => {
  const resources = new WeakMap<Key, Resource>();
  return {
    get: (key: Key, make: () => Resource): Resource => {
      const kept = resources.get(key);
      if (kept) return kept;
      const resource = make();
      resources.set(key, resource);
      return resource;
    },
    drop: (key: Key): void => {
      const resource = resources.get(key);
      resources.delete(key);
      resource?.dispose();
    },
  };
};
