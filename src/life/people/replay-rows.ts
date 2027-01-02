import { textOf } from "../../base/replay/digest.ts";
import type { Order, Person } from "./person.ts";
import type { Stage } from "./replay-stage.ts";

export const FIELDS = [
  "place",
  "motion",
  "pose",
  "habit",
  "bonds",
  "gait",
  "nerves",
  "order",
  "reports",
  "drawn",
  "goods",
  "dogs",
  "herd",
  "said",
] as const;

export const rowOf = ({ crowd, log, drawn, heard }: Stage): string[] => {
  const { people, parts } = crowd,
    index = new Map(people.map((p, k) => [p, k])),
    of = (p: Person | undefined) => (p ? (index.get(p) ?? "gone") : null),
    brief = (o: Order | undefined) => o && { ...o, by: of(o.by), mount: o.mount?.kind },
    known = people.map((p) => [p, parts.get(p)] as const);
  return [
    people.map((p) => [crowd.nameOf(p), p.x, p.y, p.z, p.face, p.size, p.kind]),
    people.map((p) => [p.pace, p.way, p.forth, p.s, p.side, p.drawn, p.shy]),
    people.map((p) => [p.act, p.own]),
    known.map(([, q]) => q && [q.habit, q.does, q.shown, q.plays]),
    known.map(([, q]) => q && [of(q.lead), of(q.mate), q.kid, q.dog, q.here]),
    known.map(([, q]) => q && [q.gait, q.lag, q.keeps, q.asks, q.track, q.hoofs, q.owes, q.rolled, q.look]),
    known.map(([, q]) => q && [q.nerves, q.seen]),
    known.map(([, q]) => q && [brief(q.told), q.stood]),
    [people.map((p) => [crowd.child(p), crowd.spared(p), crowd.quiet(p)]), log.splice(0)],
    drawn.people.splice(0),
    drawn.goods.splice(0),
    [drawn.dogs.splice(0), crowd.dogs()],
    crowd.herd,
    heard.splice(0),
  ].map(textOf);
};
