import { test } from "node:test";
import { replaysAsKept } from "../../base/replay/processes.ts";
import { here } from "../traffic/replay-page.ts";

test("the crowd walks, waits and gets out of the way as it did before", { skip: !here }, () =>
  replaysAsKept({
    kept: new URL("replay.json", import.meta.url),
    run: new URL("replay-run.ts", import.meta.url),
    renew: "RENEW=1 node --test src/life/people/replay.test.ts",
    data: "the city data or the people's models in the workshop changed",
    went: "the crowd went differently",
  }),
);
