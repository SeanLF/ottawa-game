export interface Letter {
  text: string;
  x: number;
  y: number;
  turn: number;
}
export type Measure = (text: string) => number;
const SPACING = 250,
  BEND = Math.PI / 4,
  TALL = 1.2;
export const anchorsOn = (length: number, text: number, size: number, goesOn: boolean): number[] => {
  const every = SPACING - text < SPACING / 4 ? text + SPACING / 4 : SPACING,
    walk = (from: number): number[] => {
      const out: number[] = [];
      for (let at = from; at + text / 2 <= length; at += every) if (at - text / 2 >= 0) out.push(at);
      return out;
    },
    all = walk(goesOn ? (every / 2) % every : (text / 2 + size * 2) % every);
  return all.length || goesOn ? all : walk(length / 2).slice(0, 1);
};
export const lettersOf = (text: string, size: number, apart: number, measure: Measure) => {
  const all = [...text];
  let before = 0;
  const letters = all.map((letter, k) => {
    const end = measure(all.slice(0, k + 1).join("")) + apart * size * (k + 1),
      middle = (before + end - apart * size) / 2;
    before = end;
    return { letter, middle };
  });
  return { letters, wide: Math.max(0, before - apart * size) };
};
export type Shaped = ReturnType<typeof lettersOf>;
export const along = (
  line: ArrayLike<number>,
  at: number,
  { letters, wide }: Shaped,
  near: (x: number, y: number, r: number) => boolean = () => true,
): Letter[] | null => {
  const ends: number[] = [0];
  for (let k = 2; k < line.length; k += 2)
    ends.push(ends[k / 2 - 1] + Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]));
  const spot = (far: number): { x: number; y: number; turn: number } => {
    let k = 1;
    while (k < ends.length - 1 && ends[k] < far) k += 1;
    const t = (far - ends[k - 1]) / (ends[k] - ends[k - 1] || 1),
      [ax, ay, bx, by] = [line[k * 2 - 2], line[k * 2 - 1], line[k * 2], line[k * 2 + 1]];
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, turn: Math.atan2(by - ay, bx - ax) };
  };
  const middle = spot(at);
  if (!near(middle.x, middle.y, wide / 2)) return null;
  const a = spot(at - wide / 2),
    b = spot(at + wide / 2),
    back = b.x < a.x,
    out = letters.map(({ letter, middle }): Letter => {
      const from = middle - wide / 2,
        { x, y, turn } = spot(back ? at - from : at + from);
      return { text: letter, x, y, turn: back ? turn + Math.PI : turn };
    });
  for (let k = 1; k < out.length; k += 1)
    if (Math.abs(Math.atan2(Math.sin(out[k].turn - out[k - 1].turn), Math.cos(out[k].turn - out[k - 1].turn))) > BEND)
      return null;
  return out;
};
export const folded = (text: string, most: number, measure: Measure): string[] => {
  const words = text.split(/\s+/),
    count = Math.max(1, Math.ceil(measure(text) / most)),
    ideal = measure(text) / count,
    best = new Map<number, { cost: number; lines: string[] }>(),
    rest = (from: number): { cost: number; lines: string[] } => {
      const had = best.get(from);
      if (had) return had;
      let least = { cost: from === words.length ? 0 : Infinity, lines: [] as string[] };
      for (let to = from + 1; to <= words.length; to += 1) {
        const line = words.slice(from, to).join(" "),
          off = measure(line) - ideal,
          after = rest(to),
          cost = (to === words.length && off < 0 ? off ** 2 / 2 : off ** 2) + after.cost;
        if (cost < least.cost) least = { cost, lines: [line, ...after.lines] };
      }
      best.set(from, least);
      return least;
    };
  return count === 1 ? [text] : rest(0).lines;
};
export const around = (
  text: string,
  x: number,
  y: number,
  { size, apart, most }: { size: number; apart: number; most: number },
  measure: Measure,
): Letter[] => {
  const lines = text.split("\n").flatMap((line) => folded(line, most * size, measure));
  return lines.flatMap((line, row) => {
    const { letters, wide } = lettersOf(line, size, apart, measure),
      down = y + (row - (lines.length - 1) / 2) * size * TALL;
    return letters.map(({ letter, middle }) => ({ text: letter, x: x + middle - wide / 2, y: down, turn: 0 }));
  });
};
export const room = (pad = 2) => {
  const taken: { x: number; y: number; r: number }[] = [],
    near = new Map<string, { x: number; y: number }[]>();
  return (text: string, letters: readonly Letter[], size: number): boolean => {
    const middle = letters[letters.length >> 1],
      r = size * 0.55 + pad / 2,
      mine = letters.filter(({ text: letter }) => letter !== " ");
    if (!middle || !mine.length) return false;
    if (near.get(text)?.some((o) => Math.hypot(o.x - middle.x, o.y - middle.y) < SPACING / 2)) return false;
    if (taken.some((o) => mine.some((l) => Math.abs(l.x - o.x) < r + o.r && Math.abs(l.y - o.y) < r + o.r)))
      return false;
    for (const { x, y } of mine) taken.push({ x, y, r });
    near.set(text, [...(near.get(text) ?? []), middle]);
    return true;
  };
};
