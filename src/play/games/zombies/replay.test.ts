import { test } from "node:test";
import { replaysAsKept } from "../../../base/replay/processes.ts";

test("the round of zombies happens as it did before", () =>
  replaysAsKept({
    kept: new URL("replay.json", import.meta.url),
    run: new URL("replay-run.ts", import.meta.url),
    renew: "RENEW=1 node --test src/play/games/zombies/replay.test.ts",
    data: "the replay read files",
    went: "the round went differently",
  }));
