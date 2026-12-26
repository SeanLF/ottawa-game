import type { Engine } from "./drive.ts";
import type { Wheels } from "./move.ts";

/** What is left of a car on four flat tires. */
const LEFT = { grip: 0.55, top: 0.45, launch: 0.6, power: 0.6 }, known = new WeakMap<Engine, Engine>();
export const limps = (row: Wheels): Wheels => {
  if (!row.engine) return row;
  const { engine } = row, had = known.get(engine) ?? { ...engine, grip: engine.grip * LEFT.grip, top: engine.top * LEFT.top, launch: engine.launch * LEFT.launch, power: engine.power * LEFT.power };
  known.set(engine, had);
  return { ...row, engine: had };
};
