export const firsts = <Scene extends object>(most: number) => {
  const seen = new WeakMap<Scene, WeakMap<Scene, number>>();
  return (outer: Scene, inner: Scene): boolean => {
    const rooms = seen.get(outer) ?? new WeakMap<Scene, number>(),
      times = rooms.get(inner) ?? 0;
    if (times >= most) return false;
    seen.set(outer, rooms.set(inner, times + 1));
    return true;
  };
};
