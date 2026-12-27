import { z } from "zod";

export const padButtons = {
  Gamepad_FaceButton_Bottom: 0,
  Gamepad_FaceButton_Right: 1,
  Gamepad_FaceButton_Left: 2,
  Gamepad_FaceButton_Top: 3,
  Gamepad_LeftShoulder: 4,
  Gamepad_RightShoulder: 5,
  Gamepad_LeftTriggerAxis: 6,
  Gamepad_RightTriggerAxis: 7,
  Gamepad_Special_Left: 8,
  Gamepad_Special_Right: 9,
  Gamepad_LeftThumbstick: 10,
  Gamepad_RightThumbstick: 11,
  Gamepad_DPad_Up: 12,
  Gamepad_DPad_Down: 13,
  Gamepad_DPad_Left: 14,
  Gamepad_DPad_Right: 15,
  Touchpad: 17,
} as const;
export const padSticks = { Gamepad_Left2D: 0, Gamepad_Right2D: 2 } as const;
export type PadButton = keyof typeof padButtons;
export type PadStick = keyof typeof padSticks;
export type PadKey = PadButton | PadStick;
const ways = z.templateLiteral([
  z.enum(Object.keys(padButtons) as [PadButton, ...PadButton[]]),
  ":",
  z.enum(["+", "-"]),
  z.enum(["x", "y"]),
]);
const padKeys = [...Object.keys(padButtons), ...Object.keys(padSticks)] as [PadKey, ...PadKey[]];

/** Under which heading the list of controls shows it. */
export const PARTS = ["Moving", "Hands and rides", "Map and camera", "World", "Menu"] as const;
const control = z.strictObject({
  action: z.string().regex(/^[a-z]+$/),
  is: z.enum(["stick", "hold", "press"]),
  says: z.string().min(1),
  keyboard: z.array(z.string().min(1)),
  gamepad: z.array(z.union([z.enum(padKeys), ways])),
  /** What the picture of the controller says, when its button does more than the key. */ pad: z
    .string()
    .min(1)
    .optional(),
  hidden: z.literal(true).optional(),
  /** Its keys do nothing else in this layer, not even when held. */ alone: z.literal(true).optional(),
  /** The press on the same key that a short tap of it means; it waits until the key is let go. */ taps: z
    .string()
    .optional(),
  part: z.enum(PARTS).optional(),
});
const controlSet = z.strictObject({
  extends: z.string().optional(),
  only: z.array(z.string()).optional(),
  controls: z.array(control),
});
export const controlSets = z.record(z.string(), controlSet);
export const remapping = z.record(z.string(), control.pick({ keyboard: true, gamepad: true }).partial());
export type Control = z.infer<typeof control>;
export type Sets = z.infer<typeof controlSets>;
export type Remapping = z.infer<typeof remapping>;

export const keyName = (k: string) => (k.length > 1 ? k.split(":")[0] : k);
const claims = (c: Control, k: string) =>
  (c.is === "stick" || c.alone ? ["press", "hold"] : [c.is]).map((kind) => `${kind} ${keyName(k)}`);
const claimed = (c: Control) => [...c.keyboard, ...c.gamepad].flatMap((k) => claims(c, k));
/** What a key does when it goes down. `waits`: a longer press of it means something else, so whoever minds that one does this when the key is let go. */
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
