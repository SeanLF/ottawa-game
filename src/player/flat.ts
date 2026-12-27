import type { Engine } from "./drive.ts";
import type { Wheels } from "./move.ts";

const lightly = new WeakMap<Engine, { by: number; engine: Engine }>();
/** A truck without its load has the same engine for less weight: it pulls so many times harder. */
export const eased = (row: Wheels, by: number): Wheels => {
  if (!row.engine || by === 1) return row;
  let had = lightly.get(row.engine);
  if (had?.by !== by) {
    had = { by, engine: { ...row.engine, launch: row.engine.launch * by, power: row.engine.power * by } };
    lightly.set(row.engine, had);
  }
  return { ...row, engine: had.engine };
};
/** What is left of a car on four flat tires. */
const LEFT = { grip: 0.55, top: 0.45, launch: 0.6, power: 0.6 },
  known = new WeakMap<Engine, Engine>();
export const limps = (row: Wheels): Wheels => {
  if (!row.engine) return row;
  const { engine } = row,
    had = known.get(engine) ?? {
      ...engine,
      grip: engine.grip * LEFT.grip,
      top: engine.top * LEFT.top,
      launch: engine.launch * LEFT.launch,
      power: engine.power * LEFT.power,
    };
  known.set(engine, had);
  return { ...row, engine: had };
};
