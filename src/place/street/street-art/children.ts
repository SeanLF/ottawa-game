import type * as THREE from "three";
import { me } from "../../../base/core/runtime-globals.ts";
import { company } from "../../../life/people/instanced-people.ts";
import type { Hand } from "./drawing-hands.ts";

const NEAR = 75,
  SLIP = "Female_Child_02";
export const children = async (scene: THREE.Scene, height: (x: number, y: number) => number | null) => {
  const crowd = await company(scene),
    { all, grown } = crowd,
    small = all.flatMap((_, k) => (k >= grown ? [k] : [])),
    kneel = small.filter((k) => all[k].acts.draw && all[k].id !== SLIP);
  const kindOf = ({ role, luck }: Hand, n: number): number => {
    const from =
      role === "parent"
        ? all.slice(0, grown).map((_, k) => k)
        : role === "draw"
          ? kneel
          : small.filter((k) => all[k].acts.squat);
    return from.length ? from[(Math.floor(luck * from.length) + n) % from.length] : -1;
  };
  const doing = (kind: number, { role, luck }: Hand): number[] | null => {
    const { acts } = all[kind],
      row = role === "draw" ? acts.draw : role === "watch" ? acts.squat : luck < 0.75 ? acts.hear : acts.phone;
    return row ? [row[0], row[1], row[2] * (0.9 + luck * 0.2), luck * row[1]] : null;
  };
  const scale = ({ role, luck }: Hand): number => (role === "parent" ? 0.97 + luck * 0.06 : 0.8 + luck * 0.15);
  const tall = (hand: Hand, n: number): number => (all[kindOf(hand, n)]?.tall ?? 0) * scale(hand);
  const play = (crews: Iterable<Hand[]>): void => {
    if (!kneel.length) return;
    crowd.begin();
    for (const crew of crews)
      crew.forEach((hand, n) => {
        const { x, y, face, luck, role } = hand,
          kind = Math.hypot(x - me.x, y - me.y) < NEAR ? kindOf(hand, n) : -1,
          act = kind < 0 ? null : doing(kind, hand);
        if (act)
          crowd.put(
            kind,
            x,
            y,
            height(x, y) ?? 0,
            face,
            scale(hand),
            act,
            Math.floor(luck * 4096),
            role === "watch" ? 0.4 : 0,
          );
      });
  };
  return { play, tall };
};
