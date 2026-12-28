export interface Frame {
  at: number;
  ms: number;
  script: number;
}
export interface Profile {
  startTime: number;
  nodes: { id: number; callFrame: { functionName: string }; children?: number[] }[];
  samples: number[];
  timeDeltas: number[];
}
const IDLE = new Set(["(root)", "(idle)", "", "(anonymous)"]);
export const at = (list: number[], share: number): number =>
  [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0;

const stacks = ({ nodes }: Profile): Map<number, string[]> => {
  const above = new Map<number, number>(),
    names = new Map(nodes.map((n) => [n.id, n.callFrame.functionName]));
  for (const n of nodes) for (const child of n.children ?? []) above.set(child, n.id);
  return new Map(
    nodes.map(({ id }) => {
      const seen = new Set<string>();
      for (let k: number | undefined = id; k !== undefined; k = above.get(k)) seen.add(names.get(k) ?? "");
      return [id, [...seen].filter((name) => !IDLE.has(name))];
    }),
  );
};

export const extraIn = (profile: Profile, frames: Frame[], mark: number, worst = 3): [string, number][] => {
  const stack = stacks(profile),
    marked = profile.nodes.filter((n) => n.callFrame.functionName === "speedMark").map((n) => n.id),
    first = profile.samples.findIndex((id) => marked.includes(id));
  if (first < 0) return [];
  const times: number[] = [];
  let clock = 0;
  for (const step of profile.timeDeltas) times.push((clock += step / 1000));
  const shift = mark - times[first],
    slow = new Set([...frames].sort((a, b) => b.ms - a.ms).slice(0, worst)),
    inSlow = new Map<string, number>(),
    inRest = new Map<string, number>();
  for (const [i, id] of profile.samples.entries()) {
    const now = times[i] + shift,
      frame = frames.find((f) => f.at <= now && now < f.at + f.ms);
    if (!frame) continue;
    const sums = slow.has(frame) ? inSlow : inRest,
      took = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    for (const name of stack.get(id) ?? []) sums.set(name, (sums.get(name) ?? 0) + took);
  }
  const usual = Math.max(1, frames.length - slow.size);
  return [...inSlow]
    .map(([name, ms]): [string, number] => [name, ms / slow.size - (inRest.get(name) ?? 0) / usual])
    .sort((a, b) => b[1] - a[1]);
};
