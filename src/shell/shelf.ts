export type Level = "close" | "near" | "far";
export type Levels = Partial<Record<Level, string>>;
export type Shelf = Record<string, Levels>;
export interface About { shots: string; shelf: Shelf }
const BONES = /^folk\//;
export const shelve = (files: readonly string[]): Shelf => {
  const shelf: Shelf = {};
  for (const file of [...files].sort()) {
    const [, model, level] = /^(.+?)(?:-(close|near|far))?\.glb$/.exec(file) ?? [];
    if (!model || BONES.test(model)) continue;
    const levels = (shelf[model] ??= {});
    if (level) levels[level as Level] = file; else levels.near = levels.far = file;
  }
  for (const levels of Object.values(shelf)) { levels.near ??= levels.close ?? levels.far; levels.far ??= levels.near; }
  return shelf;
};
