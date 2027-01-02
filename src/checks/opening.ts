export interface Chunk {
  file: string;
  bytes: number;
  holds: readonly string[];
  imports: readonly string[];
}
export const reached = (from: readonly string[], importsOf: (id: string) => readonly string[]): Set<string> => {
  const seen = new Set<string>(),
    waiting = [...from];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    waiting.push(...importsOf(id));
  }
  return seen;
};
export const before = (
  chunks: readonly Chunk[],
  asked: readonly string[],
): { bytes: number; missing: string[]; holds: string[] } => {
  const named = new Map(chunks.map((c) => [c.file, c])),
    seen = new Set<Chunk>(),
    missing: string[] = [],
    waiting = asked.flatMap((path) => {
      const own = chunks.find(({ holds }) => holds.some((id) => id.endsWith(`/${path}`)));
      if (!own) missing.push(path);
      return own ? [own] : [];
    });
  for (let c = waiting.pop(); c; c = waiting.pop()) {
    if (seen.has(c)) continue;
    seen.add(c);
    for (const file of c.imports) {
      const next = named.get(file);
      if (next) waiting.push(next);
      else missing.push(file);
    }
  }
  return {
    bytes: [...seen].reduce((sum, { bytes }) => sum + bytes, 0),
    missing,
    holds: [...seen].flatMap(({ holds }) => holds),
  };
};
export const judged = (name: string, is: number, most: number, slack: number): string[] =>
  is > most
    ? [`${name}: ${is} bytes, at most ${most}: load the new part late, or as data`]
    : is < most - slack
      ? [`${name}: ${is} bytes, lower it from ${most} in opening.json`]
      : [];
