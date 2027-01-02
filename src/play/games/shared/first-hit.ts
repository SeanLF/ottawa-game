import type { Post } from "../../../base/core/body-collision.ts";
import { type Car, type Met, onCar, onPost } from "../paintball/cover-hits.ts";
import { type Body, type Struck, struck, type Triple } from "../zombies/gun-state.ts";

export type Found<TBody, TCar, TThing, TWall> =
  | { of: "body"; far: number; body: Struck<TBody> }
  | { of: "car"; far: number; car: TCar; met: Met }
  | { of: "post"; far: number; post: Post; met: Met }
  | { of: "thing"; far: number; thing: TThing }
  | { of: "wall"; far: number; wall: TWall };

export interface Shot<TBody extends Body, TCar, TThing extends { far: number }, TWall extends { far: number }> {
  from: Triple;
  way: Triple;
  reach: number;
  bodies?: Iterable<TBody>;
  cars?: Iterable<TCar>;
  car?: (car: TCar, reach: number) => Met | null;
  posts?: Iterable<Post>;
  ground?: (x: number, y: number) => number;
  thing?: (reach: number) => TThing | null;
  wall?: (reach: number) => TWall | null;
}

const choose = <TBody extends Body, TCar, TThing extends { far: number }, TWall extends { far: number }>(
  best: Found<TBody, TCar, TThing, TWall> | null,
  one: Found<TBody, TCar, TThing, TWall>,
  reach: number,
): Found<TBody, TCar, TThing, TWall> | null =>
  one.far >= 0 && one.far <= reach && (!best || one.far < best.far) ? one : best;

export const firstMet = <
  TBody extends Body,
  TCar = Car,
  TThing extends { far: number } = Met,
  TWall extends { far: number } = Met,
>(
  shot: Shot<TBody, TCar, TThing, TWall>,
): Found<TBody, TCar, TThing, TWall> | null => {
  const { from, way, reach } = shot;
  let best: Found<TBody, TCar, TThing, TWall> | null = null;
  const far = (): number => best?.far ?? reach;
  for (const car of shot.cars ?? []) {
    const met = shot.car ? shot.car(car, far()) : onCar(from, way, far(), car as unknown as Car);
    if (met) best = choose(best, { of: "car", far: met.far, car, met }, reach);
  }
  for (const post of shot.posts ?? []) {
    const met = onPost(from, way, far(), post, shot.ground?.(post.x, post.y) ?? 0);
    if (met) best = choose(best, { of: "post", far: met.far, post, met }, reach);
  }
  const body = struck(from, way, shot.bodies ?? [], far());
  if (body) best = choose(best, { of: "body", far: body.far, body }, reach);
  const thing = shot.thing?.(far());
  if (thing) best = choose(best, { of: "thing", far: thing.far, thing }, reach);
  const wall = shot.wall?.(far());
  if (wall) best = choose(best, { of: "wall", far: wall.far, wall }, reach);
  return best;
};
