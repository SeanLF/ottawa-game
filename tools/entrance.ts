import { chromium, devices, type Page, webkit } from "playwright";
import { planOf } from "../src/place/buildings/interiors/blueprint.ts";
import { frontOf } from "../src/place/buildings/interiors/doorway-lanes.ts";
import { HALLS } from "../src/place/buildings/interiors/halls.ts";
import type { Door } from "../src/place/buildings/interiors/plan.ts";
import plan from "./entrance.json" with { type: "json" };
import { type Entered, readEntered, wrongVisits } from "./entrance-read.ts";
import { EARLY, WATCH } from "./entrance-watch.ts";

export const doorsOf = async (base: string, hall: string): Promise<Door[]> => {
  const own = HALLS.find(({ id }) => id === hall);
  if (own) return planOf(own).doors;
  const { doors } = (await (await fetch(`${base}indoor`)).json()) as { doors: Door[] };
  return doors;
};
const lookOf = ({ out }: Door): number => Math.atan2(-out[1], -out[0]),
  before = ({ at, out }: Door): [number, number] => [at[0] + out[0] * plan.before, at[1] + out[1] * plan.before];
export const placeOf = (base: string, door: Door | null): string => {
  const [x, y] = door ? before(door) : plan.far;
  return `${base}?still&style=${plan.style}&hour=${plan.hour}&month=${plan.month}&x=${x}&y=${y}&look=${door ? lookOf(door) : 0}`;
};
export const enter = async (page: Page, door: Door): Promise<ReturnType<typeof readEntered>> => {
  const [x, y] = before(door),
    { at, out, street } = door,
    how = { at, out, street, x, y, front: frontOf(door), look: lookOf(door), ...plan };
  await page.evaluate(`${WATCH}(${JSON.stringify(how)})`);
  await page.waitForFunction("entered.way", undefined, { timeout: plan.wait * 1000 }).catch(() => {});
  await page.keyboard.down("w");
  await page.waitForTimeout(plan.walk * 1000);
  await page.keyboard.up("w");
  return readEntered(await page.evaluate(() => (window as unknown as { entered: Entered }).entered));
};
export const enterTwice = async (open: () => Promise<Page>, door: Door) => {
  const first = await enter(await open(), door);
  return { first, again: await enter(await open(), door) };
};
const visit = async (base: string, door: Door, how: string, set: string) => {
  const phone = set === "phone",
    { defaultBrowserType: _, ...device } = devices[plan.phone],
    browser = phone
      ? await webkit.launch()
      : await chromium.launch({
          headless: true,
          channel: "chromium",
          args: ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"],
        });
  try {
    const page = await (await browser.newContext(phone ? device : { viewport: plan.viewport })).newPage();
    await page.addInitScript(
      `${EARLY}${phone ? 'Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });' : ""}`,
    );
    return await enterTwice(async () => {
      await page.goto(placeOf(base, how === "fresh" ? door : null), { waitUntil: "commit" });
      await page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, {
        timeout: plan.wait * 1000,
      });
      if (how !== "fresh") await page.waitForTimeout(plan.settle * 1000);
      return page;
    }, door);
  } finally {
    await browser.close();
  }
};
if (import.meta.main) {
  const base = process.argv[2] ?? "http://127.0.0.1:8670/",
    list = (name: string, all: string): string[] => (process.env[name] ?? all).split(",");
  for (const hall of list("HALL", "mall,elgin"))
    for (const [k, door] of (await doorsOf(base, hall)).entries()) {
      if (process.env.DOOR && !process.env.DOOR.split(",").includes(String(k))) continue;
      for (const set of list("SET", "computer,phone"))
        for (const how of list("HOW", "fresh,jump")) {
          const { first, again } = await visit(base, door, how, set),
            wrong = wrongVisits(first, again, plan.most);
          console.log(JSON.stringify({ hall, door: k, to: door.to, set, how, ...again, first: first.way, wrong }));
          if (wrong.length) process.exitCode = 1;
        }
    }
}
