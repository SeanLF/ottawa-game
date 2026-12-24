import type { World } from "../chrome";
import { CELL, name } from "../core";
import type { Spot } from "./photos";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const travel = (world: World) => {
  const { me } = world;
  let aim: Spot | null = null, low = true, face: number | null = null, wrote = 0;
  const loaded = (p: Spot) => world.tiles.has(name(Math.floor(p.x / CELL), Math.floor(p.y / CELL)));
  const hop = (p: Spot) => {
    if (calm.matches) Object.assign(me, { x: p.x, y: p.y, lift: low ? 0 : me.lift });
    else world.go(p.x, p.y, low);
  };
  const to = (p: Spot, towards?: Spot, land = me.lift < 14) => {
    const [x, y] = world.clearSpot(p.x, p.y);
    low = land;
    aim = loaded(p) ? null : p;
    hop({ x, y });
    face = towards ? Math.atan2(towards.y - y, towards.x - x) : null;
    wrote = me.look;
  };
  const step = (dt: number) => {
    if (aim && loaded(aim)) {
      const [x, y] = world.clearSpot(aim.x, aim.y), waiting = world.tour() || Math.hypot(me.x - aim.x, me.y - aim.y) < 1;
      if (waiting && Math.hypot(x - aim.x, y - aim.y) > 0.5) hop({ x, y });
      aim = null;
    }
    if (face === null) return;
    const left = Math.atan2(Math.sin(face - me.look), Math.cos(face - me.look));
    if (Math.abs(me.look - wrote) > 1e-4 || Math.abs(left) < 0.004) { face = null; return; }
    me.look += calm.matches ? left : left * (1 - Math.exp(-dt * 4));
    wrote = me.look;
  };
  const turnTo = (look: number) => { face = look; wrote = me.look; };
  return { to, step, turnTo };
};
export type Travel = ReturnType<typeof travel>;
