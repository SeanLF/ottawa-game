const plain = (o: object): boolean =>
  typeof o === "object" &&
  o !== null &&
  !(typeof Node === "function" && o instanceof Node) &&
  !(typeof Window === "function" && o instanceof Window);
export const empty = (roots: object[], behind: (o: object) => unknown = () => null): number => {
  const seen = new Set<object>(),
    next: object[] = roots.filter(plain);
  let freed = 0;
  const take = (v: unknown): void => {
    if (typeof v === "object" && v !== null && !seen.has(v) && plain(v)) {
      seen.add(v);
      next.push(v);
    }
  };
  roots.forEach((r) => seen.add(r));
  while (next.length) {
    const o = next.pop() as object;
    if (ArrayBuffer.isView(o)) {
      if (o.buffer instanceof ArrayBuffer && o.buffer.byteLength) {
        freed += o.buffer.byteLength;
        o.buffer.transfer(0);
      }
    } else if (o instanceof Map)
      for (const [k, v] of o) {
        take(k);
        take(v);
      }
    else if (o instanceof Set) for (const v of o) take(v);
    else if (Array.isArray(o)) {
      if (typeof o[0] !== "number") o.forEach(take);
    } else {
      take(behind(o));
      for (const { value } of Object.values(Object.getOwnPropertyDescriptors(o) as Record<string, PropertyDescriptor>))
        take(value);
      if ("dispose" in o && typeof o.dispose === "function") o.dispose();
    }
  }
  return freed;
};
