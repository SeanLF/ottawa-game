import { input } from "../../../base/core/controls.ts";
import { onHappen } from "../../../base/core/game-events.ts";
import { me, uni } from "../../../base/core/runtime-globals.ts";
import { see } from "../../../base/core/ui-store.ts";
import { world } from "../../../base/core/world-settings.ts";
import { settle, time } from "../../../base/replay/fixed-page.ts";
import { standsFor } from "../../../base/replay/stand-in.ts";
import { ring } from "../../../base/replay/timers.ts";
import { alarm } from "../../../life/traffic/alarm.ts";
import { hold } from "../../player/held-item.ts";
import { register } from "../game-table.ts";
import games from "../games.json" with { type: "json" };
import { tempo } from "../slow-motion.ts";
import { folk } from "./replay-crowd.ts";
import type { Scene } from "./replay-script.ts";
import { blocked, HOME, siteOf, type Told } from "./replay-site.ts";
import type { StandIns } from "./replay-stand-ins.ts";

const DT = 1 / 20;
const arms = standsFor<{ replayArms: StandIns }>(globalThis).replayArms;

const rowOf = (scene: Scene) => ({
  ...register.zombies,
  numbers: { ...games.zombies.numbers, ...scene.numbers },
  waves: scene.waves ?? register.zombies.waves,
});
const staged = async (scene: Scene) => {
  location.search = scene.query ?? "";
  world.set({ ride: "walk", style: "today", game: "zombies", who: { ...world.get().who, age: scene.age ?? "adult" } });
  uni.uT.value = 100;
  const home = scene.at ?? HOME;
  Object.assign(me, { x: home.x, y: home.y, look: 0.3, tilt: 0 });
  if (scene.best) localStorage.setItem("zombies", scene.best);
  onHappen((e) => arms.say(["happened", e.what, e.kind, e.much]));
  alarm.on((a) => arms.say(["alarm", a.kind, a.x, a.y, a.by, a.t]));
  const company = folk((x, y) => !blocked(x, y)),
    told: Told = { boards: [], player: true, pitch: 0 },
    site = siteOf(told, () => company.crowd),
    { start } = await import("./index.ts");
  const round = await start(site.stage, rowOf(scene));
  return {
    arms,
    home,
    company,
    told,
    site,
    round,
    ready: true,
    note: (what: string, value: unknown): void => arms.say([what, value]),
  };
};
export type Stage = Awaited<ReturnType<typeof staged>>;

const walker = (p: Stage["company"]["people"][number], stage: Stage) => {
  const part = stage.company.parts.get(p);
  return [p.name, p.own, p.x, p.y, p.z, p.face, p.size, part?.habit, part?.lead?.x, p.told];
};
const frameOf = (stage: Stage): [string, unknown][] => {
  const { company, site, told } = stage,
    said = arms.log.splice(0);
  return [
    ["board", told.boards.splice(0)],
    ["people", company.people.map((p) => walker(p, stage))],
    ["dogs", company.hounds.map((d) => [d.own, d.x, d.y, d.face, d.told])],
    ["said", said],
    ["player", [me.x, me.y, me.look, site.pushed.splice(0)]],
    ["camera", [site.camera.position.toArray(), site.camera.rotation.toArray()]],
    ["lights", [arms.lights.now, arms.lights.close, arms.place]],
    ["page", [hold.down, tempo.at(performance.now() / 1000), see("notice").says, localStorage.getItem("zombies")]],
    ["rule", [company.least(), input.device()]],
  ];
};
export const replay = async (scene: Scene, tell: (fields: [name: string, state: string][]) => void): Promise<void> => {
  const stage = await staged(scene);
  await scene.setup?.(stage);
  let frame = 0;
  for (let second = 0; second < scene.seconds; second += 1) {
    await scene.acts?.[second]?.(stage);
    const rows: string[][] = [];
    let names: string[] = [];
    for (let k = 0; k < 20; k += 1) {
      await scene.each?.(stage, frame);
      frame += 1;
      time.ms += DT * 1000;
      uni.uT.value += DT;
      ring();
      stage.site.looks();
      stage.round.step(DT, stage.ready);
      stage.company.step(DT);
      stage.site.looks();
      stage.round.eyes?.(stage.site.camera);
      const fields = frameOf(stage);
      names = fields.map(([name]) => name);
      rows.push(fields.map(([, state]) => JSON.stringify(state) ?? ""));
    }
    await settle(() => {});
    tell(names.map((name, f) => [name, rows.map((r) => r[f]).join()]));
  }
};
