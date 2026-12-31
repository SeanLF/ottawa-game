export interface Reading {
  step: string;
  page: number;
  textures: number;
  shapes: number;
  graphics: number;
  drawn: number;
  shaded: number;
}
export interface Limits {
  most: { page: number; textures: number; shapes: number; drawn: number; shaded: number };
  growth: { page: number; graphics: number };
  walk: { most: { textures: number; shapes: number; graphics: number } };
}
const KEPT = /GC<(0x\w+)>.*=> (\d+)kb, p=/;
export const keptIn = (kept: Map<string, number>, line: string): void => {
  const [, heap, size] = KEPT.exec(line) ?? [];
  if (heap) kept.set(heap, Number(size) / 1024);
};
export const wrongIn = (readings: Reading[], { most, growth, walk }: Limits): string[] => {
  let walked = false;
  const over = readings.flatMap((r) => {
      const name = r.step.replace(/ \d+$/, ""),
        afterWalk = name === "walk" || (walked && name !== "open");
      if (name === "walk") walked = true;
      if (afterWalk)
        return (["textures", "shapes", "graphics"] as const)
          .filter((what) => r[what] > walk.most[what])
          .map((what) => `${r.step}: ${what} ${r[what]} MB, allowed ${walk.most[what]}`);
      return [
        ...(["page", "textures", "shapes"] as const)
          .filter((what) => r[what] > most[what])
          .map((what) => `${r.step}: ${what} ${r[what]} MB, allowed ${most[what]}`),
        ...(["drawn", "shaded"] as const)
          .filter((what) => r[what] > most[what])
          .map(
            (what) => `${r.step}: ${what} ${r[what].toLocaleString("en-US")} thousand triangles, allowed ${most[what]}`,
          ),
      ];
    }),
    firsts = new Map<string, Reading>(),
    grown: string[] = [];
  for (const r of readings) {
    const name = r.step.replace(/ \d+$/, ""),
      first = firsts.get(name);
    if (!first) firsts.set(name, r);
    else
      for (const what of ["page", "graphics"] as const)
        if (r[what] - first[what] > growth[what])
          grown.push(
            `${r.step}: ${what} grew ${r[what] - first[what]} MB since ${first.step}, allowed ${growth[what]}`,
          );
  }
  return [...over, ...grown];
};
