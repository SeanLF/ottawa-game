import { atOnce } from "./run-generator.ts";
import { type Filled, shelvesOf } from "./shelves.ts";

const SLICE = 400;
self.addEventListener("message", ({ data }: MessageEvent<Parameters<typeof shelvesOf>>) => {
  const { kinds, banks } = atOnce(shelvesOf(...data)),
    tell = (part: Filled): void => {
      postMessage(part);
    };
  for (const [id, puts] of kinds)
    for (let k = 0; k < puts.length; k += SLICE) tell({ id, puts: puts.slice(k, k + SLICE) });
  tell({ banks });
});
