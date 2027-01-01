export interface Used {
  usedTimes: number;
}
export const keeping = (most: number): ((first: Used, ...parts: Used[]) => void) => {
  const kept = new WeakSet<Used>();
  let left = most;
  return (first, ...parts) => {
    if (left === 0 || kept.has(first)) return;
    kept.add(first);
    left -= 1;
    for (const one of [first, ...parts]) one.usedTimes += 1;
  };
};
export const returning = (most: number): ((key: unknown, one: Used) => void) => {
  const keep = keeping(most),
    first = new Map<unknown, WeakRef<Used>>();
  return (key, one) => {
    const had = first.get(key);
    if (!had) first.set(key, new WeakRef(one));
    else if (had.deref() !== one) keep(one);
  };
};
interface Item {
  initialCacheKey: unknown;
}
export interface Pipeline extends Used {
  vertexProgram: Used;
  fragmentProgram: Used;
}
type Find<I extends Item, L, P extends Pipeline> = (item: I, promises?: L) => P;
export const keepsShaders = <I extends Item, L, P extends Pipeline>(
  find: Find<I, L, P>,
  shaders: ReadonlyMap<unknown, Used>,
  most: { pipelines: number; shaders: number },
): Find<I, L, P> => {
  const keepPipeline = keeping(most.pipelines),
    keepShader = returning(most.shaders);
  return (item, promises) => {
    const pipeline = find(item, promises),
      shader = shaders.get(item.initialCacheKey);
    keepPipeline(pipeline, pipeline.vertexProgram, pipeline.fragmentProgram);
    if (shader) keepShader(item.initialCacheKey, shader);
    return pipeline;
  };
};
