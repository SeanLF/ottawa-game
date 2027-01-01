export class Marked<K, V> extends Map<K, V> {
  mark = 0;
  override set(key: K, value: V): this {
    this.mark += 1;
    return super.set(key, value);
  }
  override delete(key: K): boolean {
    this.mark += 1;
    return super.delete(key);
  }
  override clear(): void {
    this.mark += 1;
    super.clear();
  }
}
export const whileMarked = <T>(mark: () => number, make: () => T): (() => T) => {
  let had: { mark: number; list: T } | null = null;
  return () => {
    const now = mark();
    if (had?.mark !== now) had = { mark: now, list: make() };
    return had.list;
  };
};
