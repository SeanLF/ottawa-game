import { z } from "zod";
import { CUTS, captain, tee, type Wear, WORN } from "../people/clothes.ts";
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import raw from "./costumes.json" with { type: "json" };

export type Body = "woman" | "man";
export type Costumed = keyof typeof raw.costumes;
export type Outfit = keyof typeof raw.outfits;
const either = <T extends z.ZodType>(one: T) => z.union([one, z.strictObject({ man: one, woman: one })]),
  colour = z.string().regex(/^#[0-9a-f]{6}$/),
  text = z.string().min(1);
const heard = z.strictObject({ today: z.array(text).min(1), old: z.array(text) }),
  earn = z
    .union([
      z.strictObject({ feat: text, where: text }),
      z.strictObject({ meet: z.array(z.enum([...CUTS, "pipes", "mace"])).min(1), where: text, says: text }),
    ])
    .optional();
const sewn = z.strictObject({
    says: either(text),
    earn,
    model: text,
    cut: either(z.enum(CUTS)),
    coat: either(colour),
    accent: either(colour),
    leather: either(colour),
    pieces: z.array(z.enum(Object.keys(WORN) as [keyof typeof WORN, ...(keyof typeof WORN)[]])),
    bodies: z.strictObject({ man: text, woman: text }),
    heard,
  }),
  painted = z.strictObject({
    says: either(text),
    earn,
    paint: z.enum(["shirt", "captain"]),
    coat: either(colour),
    heard,
  });
export type Earn = NonNullable<z.infer<typeof earn>>;
const dress = z.strictObject({ top: text, topColour: text, trousers: text, trousersColour: text });
/** Own clothes that go together, put on with one press. */
export const outfits = z
  .record(z.string(), z.strictObject({ says: text, earn, man: dress, woman: dress, heard }))
  .parse(raw.outfits) as Record<
  Outfit,
  {
    says: string;
    earn?: Earn;
    man: z.infer<typeof dress>;
    woman: z.infer<typeof dress>;
    heard: { today: string[]; old: string[] };
  }
>;
export const OUTFITS = Object.keys(raw.outfits) as Outfit[];
const metres = z.number().positive(),
  part = z.number().min(-1).max(1),
  { costumes, notices, meeting } = z
    .strictObject({
      why: text,
      meeting: z.strictObject({
        far: metres,
        every: metres,
        lasts: metres,
        gap: metres,
        chest: metres,
        quiet: metres,
        many: text,
      }),
      notices: z.strictObject({
        far: metres,
        sees: part,
        rests: z.tuple([metres, metres]),
        some: part,
        slow: metres,
        lasts: metres,
        salutes: z.strictObject({ far: metres, sees: part, lasts: metres }),
      }),
      outfits: z.unknown(),
      costumes: z.record(z.string(), z.union([sewn, painted])),
    })
    .parse(raw),
  table = costumes as Record<Costumed, z.infer<typeof sewn> | z.infer<typeof painted>>;
export const COSTUMES = Object.keys(raw.costumes) as [Costumed, ...Costumed[]];
/** What gives him an outfit, or null for what everybody may wear. */
export const earns = (id: Costumed | Outfit): Earn | null =>
  (id in outfits ? outfits[id as Outfit] : table[id as Costumed]).earn ?? null;
/** What he wears from head to foot instead of his own clothes: whose model in the library, how it is painted, and which of its pieces he has on. What is painted on his own body has no model, no other person and no cut. */
export interface Costume {
  id: Costumed;
  model: string | null;
  person: string | null;
  cut: (typeof CUTS)[number] | null;
  wear: Wear /** The hat that decides how low his hair is pressed down. */;
  hat: string | false;
}
const of = <T>(v: T | { man: T; woman: T }, body: Body): T =>
    typeof v === "object" && v !== null && "man" in v ? v[body] : v,
  ink = (c: string): number => Number.parseInt(c.slice(1), 16);
export const costumeOf = (id: Costumed, body: Body): Costume => {
  const c = table[id];
  if ("paint" in c)
    return {
      id,
      model: null,
      person: null,
      cut: null,
      hat: false,
      wear: c.paint === "captain" ? captain(ink(of(c.coat, body))) : tee(ink(of(c.coat, body)), true, true),
    };
  const person = c.bodies[body],
    suits = wardrobe.suits as Record<string, { row: { hat?: string | false } } | undefined>,
    olden = wardrobe.olden.people as Record<string, { hat: string | false } | undefined>;
  return {
    id,
    model: c.model,
    person,
    cut: of(c.cut, body),
    hat: (suits[c.model]?.row ?? olden[person])?.hat ?? false,
    wear: [
      ink(of(c.coat, body)),
      ink(of(c.accent, body)),
      ink(of(c.leather, body)),
      c.pieces.reduce((n, p) => n + WORN[p], 16),
    ],
  };
};
export const nameOf = (id: Costumed, body: Body): string => of(table[id].says, body);
interface Seer {
  x: number;
  y: number;
  face: number;
  own: number /** Children, and people in religious dress, have nothing to do with it. */;
  child: boolean;
  spared: boolean;
  mountie: boolean;
  officer: boolean;
}
const lot = (own: number, salt: number): number => {
  const v = Math.sin(own * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** What somebody close by does about his costume: a Mountie salutes another one, and now and then somebody has a question. */
export const notice = (
  id: Costumed | Outfit,
  old: boolean,
  him: { x: number; y: number },
  p: Seer,
  turn: number,
): { does: "salutes" } | { does: "asks"; says: string } | null => {
  const dx = him.x - p.x,
    dy = him.y - p.y,
    far = Math.hypot(dx, dy),
    sees = (dx * Math.cos(p.face) + dy * Math.sin(p.face)) / (far || 1),
    all = (id in outfits ? outfits[id as Outfit] : table[id as Costumed]).heard[old ? "old" : "today"];
  if (p.child || p.spared) return null;
  if (p.mountie)
    return id === "mountie" && far < notices.salutes.far && sees > notices.salutes.sees ? { does: "salutes" } : null;
  if (p.officer || !all.length || far > notices.far || sees < notices.sees || lot(p.own, 3) > notices.some) return null;
  return { does: "asks", says: all[turn % all.length] };
};
/** Seconds until the next one says something. */
export const rests = (turn: number): number =>
  notices.rests[0] + (notices.rests[1] - notices.rests[0]) * lot(turn + 1, 7);
export const meetings = COSTUMES.flatMap((id) => {
  const by = earns(id);
  return by && "meet" in by ? [{ id, ...by }] : [];
});
export { notices, meeting };
