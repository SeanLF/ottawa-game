import kinds from "./detailed-cars.json" with { type: "json" };

export const fineSlot = <T>(
  visible: boolean,
  paint: number,
  geometry: number,
  near: ReadonlyMap<number, T>,
): T | undefined => (visible && paint >= 0 ? near.get(geometry) : undefined);

export const finePaint = (paint: number, shift: 16 | 8 | 0): number => {
  const code = paint < 0 ? -paint - 1 : paint;
  return (((code >> shift) & 255) / 255) ** 2;
};

export const fineBrake = (mark: number): number => Math.min(1, Math.max(0, Math.floor(mark + 0.02)));

const failed = [0b0000, 0b0001, 0b0010, 0b0100, 0b1000, 0b0011, 0b1100, 0b1111];
export const fineLamps = (mark: number): number => {
  if (mark < -0.5) return 0;
  const fault = mark < 2 ? Math.round(Math.max(0, mark % 1) * 10) : 0;
  return 0b1111 ^ (failed[fault] ?? 0);
};

type Shell = { front: number; rear: number; wide: number; tall: number };
type FineModel = { id: string; file?: string; fallback?: Shell & { id: string } } & Shell;
const models: Record<string, { shell: Shell; fallback?: string } | undefined> = kinds;

const sized = <T extends FineModel>(row: T, shell: Shell): T => ({
  ...row,
  ...shell,
  long: shell.front - shell.rear,
  fallback: { id: row.id, front: row.front, rear: row.rear, wide: row.wide, tall: row.tall },
});

export const fallbackModel = <T extends FineModel>(rows: readonly T[], id: string | undefined): T | undefined => {
  if (id === undefined) return undefined;
  const own = rows.find((row) => row.id === id);
  if (own) return own;
  const model = models[id];
  const source = model?.fallback && rows.find((row) => row.id === model.fallback);
  return source ? { ...sized(source, model.shell), id, file: source.file ?? source.id } : undefined;
};

export const trafficModels = <T extends FineModel>(rows: readonly T[]): T[] => {
  const originals = rows.map((row) => {
    const model = models[row.id];
    return model ? sized(row, model.shell) : row;
  });
  for (const [id, model] of Object.entries(models)) {
    if (!model?.fallback || originals.some((row) => row.id === id)) continue;
    const fallback = fallbackModel(rows, id);
    if (!fallback) throw new Error(`Missing fallback for ${id}`);
    originals.push(fallback);
  }
  return originals;
};

export const roadWidth = (row: FineModel): number => (row.fallback ? row.wide : Math.min(row.wide, 2.75) - 0.3);

export const shellFit = (from: Shell, to: Shell) => {
  const z = (to.front - to.rear) / (from.front - from.rear);
  return { x: to.wide / from.wide, y: to.tall / from.tall, z, shift: to.front - from.front * z };
};
