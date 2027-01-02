import { fixTimers } from "../../base/replay/timers.ts";
import { page as streets } from "../traffic/replay-page.ts";
import { standIns } from "./replay-company.ts";

const SHAMS: Record<string, string> = {
  "src/life/people/instanced-people.ts": `export const AGAIN = 8000;
    export const company = () => globalThis.replayStandIns.company();`,
  "src/life/people/dogs.ts": "export const dogs = () => globalThis.replayStandIns.dogs();",
  "src/life/people/props.ts": "export const props = () => globalThis.replayStandIns.props();",
};

export const page = (seed: number): void => {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { getGamepads: () => [] } });
  fixTimers();
  Object.assign(globalThis, { replayStandIns: standIns });
  streets(seed, SHAMS);
  Object.assign(globalThis, { location: new URL("http://city.test/?whole") });
  Object.assign(document, { documentElement: { dataset: {}, style: { setProperty: () => {} } } });
};
