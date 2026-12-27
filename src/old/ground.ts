import * as THREE from "three";
import type { Block } from "../city/block";
import { CELL, opaque } from "../core/core";
import type { Net, Strip } from "./net";
import { FAR, inked, relaid } from "./roadbed";

/** The two pictures through which src/city/look.ts knows the roads of a block. */
export interface Roads {
  drive: { value: THREE.Texture };
  pave: { value: THREE.Texture };
}
const ZERO = 0.50196,
  SIDE = 3.984375,
  WIDEST = 12;
const coded = (metres: number, range: number): number =>
  Math.max(0, Math.min(255, Math.round((metres / range + ZERO) * 255)));
/** The strips that reach into each block. */
const byBlock = (strips: readonly Strip[]): Map<string, Strip[]> => {
  const out = new Map<string, Strip[]>(),
    room = WIDEST - FAR;
  for (const s of strips)
    for (
      let i = Math.floor((Math.min(s[0], s[2]) - room) / CELL);
      i <= Math.floor((Math.max(s[0], s[2]) + room) / CELL);
      i += 1
    )
      for (
        let j = Math.floor((Math.min(s[1], s[3]) - room) / CELL);
        j <= Math.floor((Math.max(s[1], s[3]) + room) / CELL);
        j += 1
      ) {
        const at = `${i},${j}`,
          had = out.get(at);
        if (had) had.push(s);
        else out.set(at, [s]);
      }
  return out;
};
/** Lays the streets of 1893 into the ground pictures of the blocks where they differ from today's, and gives today's back. */
export const beds = ({ kept, gone, lost }: Net) => {
  const [stay, left, back] = [kept, gone, lost].map(byBlock),
    laid = new Map<Block, (Roads & { was: [THREE.Texture, THREE.Texture] }) | null>();
  const lift = (block: Block): void => {
    const had = laid.get(block);
    laid.delete(block);
    if (!had) return;
    for (const [k, one] of [had.drive, had.pave].entries()) {
      one.value.dispose();
      one.value = had.was[k];
    }
  };
  const lay = async (block: Block): Promise<void> => {
    const at = `${block.i},${block.j}`,
      roads = (block.land.material as THREE.Material).userData.roads as Roads;
    if (laid.has(block) || !(left.has(at) || back.has(at))) return;
    laid.set(block, null);
    const [drive, pave] = await Promise.all([
      opaque(block.pictures.drive, false, { flip: false }),
      block.pictures.pave ? opaque(block.pictures.pave, false, { flip: false, red: true }) : null,
    ]);
    if (!laid.has(block) || block.gone) {
      drive.dispose();
      pave?.dispose();
      laid.delete(block);
      return;
    }
    const { data: D, width: n } = drive.image,
      P = pave?.image.data,
      x0 = block.i * CELL,
      y0 = block.j * CELL,
      [a, b, c] = [stay, left, back].map((m) => inked(m.get(at) ?? [], x0, y0, n));
    const bed = relaid(
        {
          lane: Float32Array.from({ length: n * n }, (_, k) => (D[k * 4] / 255 - ZERO) * block.kerb),
          side: Float32Array.from({ length: n * n }, (_, k) => (P ? (P[k] / 255 - ZERO) * SIDE : FAR)),
        },
        a,
        b,
        c,
      ),
      walks = new Uint8Array(n * n);
    for (let k = 0; k < n * n; k += 1) {
      D[k * 4] = coded(bed.lane[k], block.kerb);
      walks[k] = coded(bed.side[k], SIDE);
    }
    pave?.dispose();
    const side = Object.assign(new THREE.DataTexture(walks, n, n, THREE.RedFormat), {
      magFilter: THREE.LinearFilter,
      minFilter: THREE.LinearFilter,
      needsUpdate: true,
    });
    laid.set(block, { ...roads, was: [roads.drive.value, roads.pave.value] });
    roads.drive.value = drive;
    roads.pave.value = side;
  };
  return {
    lay: (block: Block): void => {
      lay(block).catch((e: unknown) => {
        laid.delete(block);
        console.warn("no old streets", String(e));
      });
    },
    lift,
  };
};
