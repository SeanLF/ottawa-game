import { cityOf } from "../cities/city";
import { CELL, me, uni } from "../core/core";
import type { Block } from "../city/block";
import { cellsWithin } from "../page/curtain";
import { world } from "../core/world";
import { oldWave } from "../core/past";
import { neonWave, streetGlow, LOW, SPAN, uNeon, uNeonBox, uStreetBox, WIDE, TEXEL } from "./shader";
import { lampsIn, type Lamplight, painted } from "./lamplight.ts";

type Lit = Block & { lamps?: Lamplight[] };
const STEP = 24,
  PAUSE = 250,
  NIGHT = 0.03,
  /** Solarpunk keeps its nights dark. */ DIM = 0.5,
  LATE = [23, 6] as const,
  ALL_NIGHT = /bar|pub|brew|club|lounge|night|pizza|shawarma|convenience|hotel/;
const sums = new Float32Array(WIDE * WIDE * 5);
/** The street lamps and the shop windows of the city as it is, painted into the picture of lights that the neon city uses too: people, cars, trees and walls stand in their light, and not the ground alone. */
export const lamplight = (
  blocks: ReadonlyMap<string, Lit>,
  /** The lamps of a cell where no block stands yet, or the street would stay dark until one does. */ unbuilt: (
    i: number,
    j: number,
  ) => readonly Lamplight[],
) => {
  let at = { x: Infinity, y: Infinity },
    due = 0,
    told = "";
  return (now: number): void => {
    const { style, hour } = world.get(),
      night = uni.uNight.value,
      mine = night > NIGHT && (neonWave() || oldWave() || (uNeon.value.x < 0.004 && !cityOf(style).scene));
    uNeonBox.value.w = mine ? night * (me.dream ? DIM : 1) : 0;
    if (!mine) {
      told = "";
      return;
    }
    if (now < due) return;
    const late = hour >= LATE[0] || hour < LATE[1],
      ready = [...blocks.values()].filter((b) => b.lamps),
      lit = new Set(ready.map((b) => `${b.i},${b.j}`)),
      rest = cellsWithin(me.x, me.y, (WIDE * TEXEL) / 2, CELL).flatMap(([i, j]) =>
        lit.has(`${i},${j}`) ? [] : unbuilt(i, j),
      ),
      key = `${me.dream} ${late} ${ready.length} ${rest.length} ${ready.reduce((n, b) => n + b.i * 31 + b.j, 0)}`;
    if (key === told && Math.hypot(at.x - me.x, at.y - me.y) < STEP) return;
    due = now + PAUSE;
    told = key;
    at = { x: me.x, y: me.y };
    const x0 = Math.round(me.x / STEP) * STEP - (WIDE * TEXEL) / 2,
      y0 = Math.round(me.y / STEP) * STEP - (WIDE * TEXEL) / 2;
    painted(
      [
        ...lampsIn(rest, me.dream ? 2 : 1, []),
        ...ready.flatMap((b) =>
          lampsIn(
            b.lamps ?? [],
            me.dream ? 2 : 1,
            me.dream ? [] : b.signs.filter(([, , , , , , , sort]) => !late || ALL_NIGHT.test(sort)),
          ),
        ),
      ],
      { x0, y0, wide: WIDE, texel: TEXEL, low: LOW, span: SPAN },
      sums,
      streetGlow.image.data as Uint8Array,
    );
    uStreetBox.value.x = x0;
    uStreetBox.value.y = y0;
    streetGlow.needsUpdate = true;
  };
};
