import { type Block, maskOf } from "../city/block";
import type { Terrain } from "../city/terrain";
import { CELL, me } from "../core";
import { type Footing, pavedAt } from "./needs.ts";

type Pixels = Uint8ClampedArray;
/** Reads the two ground pictures of a block when somebody first skates there. Undefined means they are still on their way. */
export const paving = (land: Pick<Terrain, "at" | "track">) => {
  const known = new WeakMap<Block, { mask: Pixels; drive: Pixels; n: number } | null>();
  const pixels = async (b: Block, which: "mask" | "drive"): Promise<ImageData> => {
    const picture = await createImageBitmap(await maskOf(b, which), { premultiplyAlpha: "none", colorSpaceConversion: "none" }), board = new OffscreenCanvas(picture.width, picture.height).getContext("2d", { willReadFrequently: true });
    if (!board) throw new Error("no canvas");
    board.drawImage(picture, 0, 0);
    picture.close();
    return board.getImageData(0, 0, board.canvas.width, board.canvas.height);
  };
  return (x: number, y: number): Footing | null | undefined => {
    const b = land.at(x, y);
    if (!b) return undefined;
    if (land.track(x, y, 0)) return "smooth";
    const have = known.get(b);
    if (have === undefined) { known.set(b, null); Promise.all([pixels(b, "mask"), pixels(b, "drive")]).then(([mask, drive]) => known.set(b, { mask: mask.data, drive: drive.data, n: mask.width })).catch((e: unknown) => { console.warn("no paving", String(e)); }); }
    if (!have) return undefined;
    const { n, mask, drive } = have, cell = (v: number, at: number) => Math.max(0, Math.min(n - 1, Math.floor((v / CELL - at) * n))), k = (cell(y, b.j) * n + cell(x, b.i)) * 4;
    return pavedAt([mask[k], mask[k + 1], mask[k + 2]], [drive[k], drive[k + 1], drive[k + 2]], Boolean(me.dream));
  };
};
