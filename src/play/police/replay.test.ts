import { test } from "node:test";
import { replaysAsKept } from "../../base/replay/processes.ts";
import { here } from "../../life/traffic/replay-page.ts";

test("theft and pursuit happen as they did before", { skip: !here }, () =>
  replaysAsKept({
    kept: new URL("replay.json", import.meta.url),
    run: new URL("replay-run.ts", import.meta.url),
    renew: "RENEW=1 node --test src/play/police/replay.test.ts",
    data: "the city data or vehicle models in the workshop changed",
    went: "theft or pursuit went differently",
  }),
);
