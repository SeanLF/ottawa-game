import type { Plan, Room } from "./plan.ts";
import table from "./places.json" with { type: "json" };

interface Kit {
  group: string;
  goods: string[];
  once?: string[];
}
const kits = table.kits as Record<string, Kit>,
  places = table.places as [name: string, kit: string, least: number][],
  WIDE = 260;
const LIKE: Record<string, string[]> = {
  food: ["kitchen", "cafe"],
  market: ["market", "cafe"],
  tech: ["workshop"],
  health: ["care"],
  beauty: ["care", "sewing"],
  sport: ["play", "lending"],
  home: ["reading", "making"],
  service: ["help", "lending"],
};
/** The same rooms in the winter garden: every room keeps its walls and gets another use. Large rooms choose first. */
export const dreamed = (plan: Plan): Plan => {
  const left = [...places],
    given = new Map<Room, Room>();
  let last = "";
  const all = plan.stories
    .flatMap((s) => s.rooms)
    .filter((r) => !r.shut && r.door && !r.fitted)
    .sort((a, b) => Number(a.late ?? false) - Number(b.late ?? false) || b.area - a.area || a.at[0] - b.at[0]);
  for (const r of all) {
    if (!left.length) left.push(...places.filter(([, , least]) => least === 0));
    const fits = left.filter(([, kit, least]) => (r.area > WIDE ? least <= r.area : least === 0) && kit !== last),
      like = fits.filter(([, kit]) => LIKE[r.group]?.includes(kit)),
      some =
        r.area > WIDE && fits.some(([, , least]) => least > 0)
          ? fits.filter(([, , least]) => least > 0)
          : like.length
            ? like
            : fits,
      one = some[0] ?? fits[0] ?? left[0];
    left.splice(left.indexOf(one), 1);
    const [name, kit] = one;
    last = kit;
    given.set(r, {
      ...r,
      name,
      kind: kit,
      group: kits[kit].group,
      goods: kits[kit].goods,
      ...(kits[kit].once && { once: kits[kit].once }),
    });
  }
  return { ...plan, stories: plan.stories.map((s) => ({ ...s, rooms: s.rooms.map((r) => given.get(r) ?? r) })) };
};
