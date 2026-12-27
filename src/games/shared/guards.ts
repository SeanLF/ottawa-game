import * as T from "three";
import { company } from "../../people/bodies";
import { me } from "../../core/core";
import { WORN } from "../../people/clothes";
import uniforms from "../../taking/drivers.json";
import { flash } from "./flash.ts";
import { called, type Guard, type Him, posted, type Round, senses, type Spot, watches } from "./watch.ts";

/** What stands in the way, and how high the floors are. */
export interface Ground {
  meet: (
    from: [number, number, number],
    way: [number, number, number],
    reach: number,
  ) => { t: number; kind?: string } | null;
  story: (level: number) => { floor: number };
}
/** A dot on the small map. With a face it shows where it looks. */
export interface Light {
  x: number;
  y: number;
  tone: string;
  name?: string;
  face?: number;
}
const CALM = "#e08600",
  ALERT = "#d52b1e",
  ELSEWHERE = "#8a8f98",
  /** From here on an arrow at the edge of the screen says where he is. */ TELLS = 0.12,
  TURN = Math.PI / 2;
const hex = (v: string): number => Number.parseInt(v.slice(1), 16);

/** Guards on their rounds, for every game and quest that has some: they see, they hear, they come and look, and `step` says when one has him. */
export const guards = async (scene: T.Scene, ground: Ground, rounds: readonly Round[]) => {
  const draw = await company(scene, true),
    { bodies, coat, second, leather } = uniforms.clothes.guard,
    matrix = new T.Matrix4();
  const kinds = bodies.slice(0, 2).map((id) => draw.all.findIndex((body) => body.id === id)),
    wear: [number, number, number, number] = [hex(coat), hex(second), hex(leather), WORN.boots];
  const fresh = (): Guard[] => rounds.map((r) => posted(r, ground.story(r.level).floor)),
    lamps = rounds.map(() => flash(senses.beam, senses.angle));
  let list = fresh();
  scene.add(...lamps);
  const clear = (a: Spot, b: Spot, height: number): boolean => {
    const far = Math.hypot(a.x - b.x, a.y - b.y);
    return (
      far < 0.3 ||
      ground.meet([a.x, a.y, a.z + height], [(b.x - a.x) / far, (b.y - a.y) / far, (b.z - a.z) / far], far)?.kind !==
        "wall"
    );
  };
  return {
    clear,
    again: (): void => {
      list = fresh();
    },
    /** Whether one of them has him now. */
    step: (dt: number, now: number, him: Him): boolean => {
      list = list.map((g) => watches(g, him, now, dt, clear));
      return list.some((g) => g.sure >= 1);
    },
    /** The nearest one goes to look what was there. */
    calls: (there: Spot, now: number): void => {
      const far = (g: Guard): number => Math.hypot(g.x - there.x, g.y - there.y, 3 * (g.z - there.z)),
        first = list.reduce((a, b) => (far(b) < far(a) ? b : a));
      list = list.map((g) => (g === first ? called(g, there, now) : g));
    },
    /** `through`: they shine through the walls. */
    draw: (through: boolean): void => {
      draw.begin();
      list.forEach((g, k) => {
        const kind = kinds[k % kinds.length],
          { acts } = draw.all[kind],
          [first, count, fps, speed] = g.goes || !acts.stand ? acts.walk : acts.stand,
          act = [first, count, speed && g.goes ? (fps * g.goes) / speed : fps, k * 13],
          lamp = lamps[k];
        matrix.makeRotationY(g.face + TURN).setPosition(g.x, g.z, -g.y);
        draw.set(kind, g.x, g.y, matrix, act, 0, false, 0, 0, wear, false);
        if (through) draw.shine(kind, matrix, act, wear);
        lamp.position.set(g.x + Math.cos(g.face) * 0.24, g.z + 1.22, -g.y - Math.sin(g.face) * 0.24);
        lamp.rotation.y = g.face + TURN;
        lamp.scale.z =
          (ground.meet([g.x, g.y, g.z + 1.22], [Math.cos(g.face), Math.sin(g.face), 0], senses.beam)?.t ??
            senses.beam) / senses.beam;
      });
    },
    /** Those on his floor, or all of them. */
    lights: (level: number | null, all: boolean): Light[] =>
      list
        .filter((g) => all || g.level === level)
        .map((g) => ({
          x: g.x,
          y: g.y,
          face: g.face,
          tone: g.level !== level ? ELSEWHERE : g.sure > 0 ? ALERT : CALM,
        })),
    /** Where the ones are who are about to have him, clockwise from ahead. */
    arrows: ({ x, y }: { x: number; y: number }): number[] =>
      list.filter((g) => g.sure > TELLS).map((g) => me.look - Math.atan2(g.y - y, g.x - x)),
    stop: (): void => {
      draw.begin();
      for (const lamp of lamps) {
        lamp.removeFromParent();
        lamp.geometry.dispose();
        (lamp.material as T.Material).dispose();
      }
    },
  };
};
