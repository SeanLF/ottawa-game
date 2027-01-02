import { control, type Control } from "../contracts/controls.ts";
import { z } from "zod";

const controlSet = z.strictObject({
  extends: z.string().optional(),
  only: z.array(z.string()).optional(),
  controls: z.array(control),
});
export const controlSets = z.record(z.string(), controlSet);
export const remapping = z.record(z.string(), control.pick({ keyboard: true, gamepad: true }).partial());
export type Sets = z.infer<typeof controlSets>;
export type Remapping = z.infer<typeof remapping>;

export const keyName = (k: string) => (k.length > 1 ? k.split(":")[0] : k);
const claims = (c: Control, k: string) =>
  (c.is === "stick" || c.alone ? ["press", "hold"] : [c.is]).map((kind) => `${kind} ${keyName(k)}`);
const claimed = (c: Control) => [...c.keyboard, ...c.gamepad].flatMap((k) => claims(c, k));
export const pressOf = (
  active: readonly Control[],
  fits: (c: Control) => boolean,
): { does: Control; waits: boolean } | null => {
  const does = active.find((c) => c.is === "press" && fits(c));
  return does ? { does, waits: active.some((c) => c.taps === does.action && fits(c)) } : null;
};
export const conflicts = (controls: Control[]) => {
  const owner = new Map<string, string>(),
    found = new Set<string>();
  for (const c of controls)
    for (const claim of claimed(c)) {
      const had = owner.get(claim);
      if (had && had !== c.action) found.add(`${had} and ${c.action} on ${claim.slice(claim.indexOf(" ") + 1)}`);
      owner.set(claim, c.action);
    }
  return [...found];
};
const over = (under: Control[], top: Control[]) => {
  const clash = conflicts(top);
  if (clash.length) throw new Error(`two actions on one key: ${clash.join(", ")}`);
  const taken = new Set(top.flatMap(claimed)),
    free = (c: Control) => (k: string) => !claims(c, k).some((claim) => taken.has(claim));
  const kept = under.map(
    (c) =>
      top.find((t) => t.action === c.action) ?? {
        ...c,
        keyboard: c.keyboard.filter(free(c)),
        gamepad: c.gamepad.filter(free(c)),
      },
  );
  return [...kept, ...top.filter((t) => !under.some((c) => c.action === t.action))];
};
export const resolve = (sets: Sets, room: string, layers: string[] = [], remaps: Remapping = {}) => {
  const get = (name: string) => {
    if (!Object.hasOwn(sets, name)) throw new Error(`no control set ${name}`);
    return sets[name];
  };
  const rooms: Sets[string][] = [];
  for (let name: string | undefined = room; name; name = rooms[0].extends) {
    const next = get(name);
    if (rooms.includes(next)) throw new Error(`control set ${name} extends itself`);
    rooms.unshift(next);
  }
  const all = [...rooms, ...layers.map(get)].reduce<Control[]>(
    (under, { only, controls }) => over(only ? under.filter((c) => only.includes(c.action)) : under, controls),
    [],
  );
  return over(
    all,
    all.filter((c) => Object.hasOwn(remaps, c.action)).map((c) => ({ ...c, ...remaps[c.action] })),
  );
};
