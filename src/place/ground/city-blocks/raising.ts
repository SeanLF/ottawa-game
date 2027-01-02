import type * as THREE from "three";
import type { houses } from "../../buildings/houses/index.ts";
import { type Block, raise } from "./block.ts";
import type { gate } from "./stream.ts";

type Ways = Parameters<typeof raise>[2];
type Marks = Ways["marks"];
interface Market {
  marksFor: <M extends Marks>(i: number, j: number, marks: M) => Promise<M>;
}

export const raising =
  ({
    scene,
    known,
    laid,
    block,
    market,
    books,
    homes,
    turn,
  }: {
    scene: THREE.Scene;
    known: Promise<readonly [Marks, Ways["kinds"], ...unknown[]]>;
    laid: Promise<unknown>;
    block: ReturnType<typeof gate>["block"];
    market: () => Promise<Market> | null;
    books: Ways["books"];
    homes: Pick<ReturnType<typeof houses>, "draws">;
    turn: Ways["turn"];
  }) =>
  async (i: number, j: number, was?: Block) => {
    const [marks, kinds] = await known;
    await laid.catch(() => null);
    return block(
      await raise(
        i,
        j,
        {
          scene,
          marks: (await (await market())?.marksFor(i, j, marks)) ?? marks,
          kinds,
          books,
          read: (lot) => homes.draws(lot) && !books.redone(lot.own),
          turn,
        },
        was,
      ),
      was !== undefined,
    );
  };
