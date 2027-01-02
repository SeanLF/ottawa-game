import { drain, me, uni } from "../../base/core/runtime-globals.ts";
import { world as town } from "../../base/core/world-settings.ts";
import { settle, time } from "../../base/replay/fixed-page.ts";
import { hails } from "../../place/street/sitting/greetings.ts";
import { warnOf } from "../../place/street/street-life/danger-state.ts";
import { today } from "../events/crowd-days/crowd-areas.ts";
import { type Row, rowsOf } from "./replay-rows.ts";
import { type Act, always, STREET, WAGONS } from "./replay-script.ts";
import { type Spot, type Stage, staged } from "./replay-stage.ts";
import type { Traffic } from "./traffic.ts";

const DT = 1 / 60;
const loads = (): Promise<void> => settle(() => drain(64, 1e12));

interface Scene {
  name: string;
  seconds: number;
  style: "today" | "old";
  month: number;
  snow: number;
  waits: string;
  acts: Record<number, Act>;
  at: (net: Traffic["net"]) => Spot;
}
const lightNear =
  (x: number, y: number) =>
  (net: Traffic["net"]): Spot => {
    const [a, b] = [...net.lights].sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0];
    return { x: a, y: b };
  };
const bridge = (net: Traffic["net"]): Spot => {
  const span = (at: number[]) => Math.hypot(at[at.length - 2] - at[0], at[at.length - 1] - at[1]);
  const [, , , , , , , , , ...at] = net.ways
    .filter((w) => w[7] === 1 && w[6] >= 3 && Math.hypot(w[9], w[10]) < 1500)
    .sort((p, q) => span(q.slice(9)) - span(p.slice(9)))[0];
  return { x: (at[0] + at[at.length - 2]) / 2, y: (at[1] + at[at.length - 1]) / 2 };
};
export const SCENES: readonly Scene[] = [
  {
    name: "downtown crossing",
    seconds: 80,
    style: "today",
    month: 6,
    snow: 0,
    waits: "sedan",
    acts: STREET,
    at: lightNear(-152, 333),
  },
  { name: "bridge in snow", seconds: 40, style: "today", month: 1, snow: 1, waits: "plough", acts: STREET, at: bridge },
  {
    name: "old town",
    seconds: 40,
    style: "old",
    month: 6,
    snow: 0,
    waits: "cart",
    acts: { ...STREET, ...WAGONS },
    at: lightNear(-152, 333),
  },
];

const opens = async (scene: Scene): Promise<Stage> => {
  town.set({ style: scene.style, month: scene.month, hour: 8, game: "none" });
  uni.uSeason.value.x = scene.snow;
  uni.uT.value = 0;
  today.month = 0;
  hails.him = null;
  warnOf([]);
  Object.assign(me, { x: -152, y: 333, look: 2.36, lift: 0, dream: 0 });
  const stage = await staged();
  await loads();
  Object.assign(stage.spot, scene.at(stage.t.net));
  Object.assign(me, stage.spot);
  if (scene.snow) stage.ground.deck = stage.spot;
  stage.t.step(DT);
  for (let k = 0; !stage.t.ready(scene.waits); k += 1) {
    if (k > 2000) throw new Error(`no ${scene.waits} arrived`);
    await loads();
  }
  return stage;
};
export const replay = async (scene: Scene, tell: (second: number, rows: Row[]) => void): Promise<void> => {
  const stage = await opens(scene);
  for (let second = 0; second < scene.seconds; second += 1) {
    scene.acts[second]?.(stage);
    always(stage, second);
    for (let k = 0; k < 60; k += 1) {
      time.ms += DT * 1000;
      uni.uT.value += DT;
      stage.t.step(DT);
    }
    await loads();
    tell(second, rowsOf(stage.t, stage.flush()));
  }
};
