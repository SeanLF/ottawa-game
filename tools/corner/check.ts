import type { Page } from "playwright";
import limits from "./check.json" with { type: "json" };

const { devices, webkit } = await import("playwright"),
  base = (process.argv[2] ?? "http://127.0.0.1:8489/").replace(/\/?$/, "/"),
  into = process.env.PICTURES,
  ENGINE = /maplibre|\/chart(-[\w-]+)?\.[jt]s|tiles\.openfreemap/,
  LINES = /\/models\/corner\//,
  wrong: string[] = [],
  asked: string[] = [],
  sizes: number[] = [],
  bytes = (): number => sizes.reduce((n, b) => n + b, 0);
const browser = await webkit.launch();
const say = (ok: boolean, what: string): void => {
  console.log(`${ok ? "ok" : "WRONG"}  ${what}`);
  if (!ok) wrong.push(what);
};
const engine = (): string[] => asked.filter((url) => ENGINE.test(url));
const open = async (query: string, dark = false): Promise<Page> => {
  const { defaultBrowserType: _, ...device } = devices[limits.device],
    page = await (await browser.newContext({ ...device, colorScheme: dark ? "dark" : "light" })).newPage();
  asked.length = sizes.length = 0;
  await page.addInitScript(`navigator.getGamepads = () => [];
localStorage.setItem("welcomed", "1");
Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });`);
  page.on("request", (r) => asked.push(r.url()));
  page.on("response", (r) => {
    if (LINES.test(r.url()))
      void r
        .body()
        .then((b) => {
          sizes.push(b.length);
        })
        .catch((e: unknown) => console.warn("a square without its size", String(e)));
  });
  page.on("pageerror", (e) => say(false, `error: ${String(e).slice(0, 300)}`));
  await page.goto(`${base}?${query}`, { waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, { timeout: 60_000 });
  await page.locator("[data-painted], .chart[data-drawn]").first().waitFor({ state: "attached", timeout: 20_000 });
  await page.waitForTimeout(limits.settle * 1000);
  return page;
};
const shot = async (page: Page, name: string): Promise<void> => {
  if (into) await page.screenshot({ path: `${into}/${name}.png` });
};
try {
  const page = await open(limits.query);
  say(!engine().length, `the opening loads no file of MapLibre ${engine().slice(0, 3).join(" ")}`);
  say(
    bytes() > 0 && bytes() < limits.most.start,
    `the corner map fetches ${bytes()} bytes at the start, under ${limits.most.start}`,
  );
  await shot(page, "open");
  await page.getByRole("button", { name: "Skip" }).tap();
  const placed = (): Promise<string> =>
      page
        .locator(".chart canvas")
        .first()
        .evaluate((c) => (c as HTMLCanvasElement).style.transform),
    from = await placed();
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await page.waitForTimeout(limits.walk * 1000);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  say((await placed()) !== from, "the corner map follows the walk");
  say(!engine().length, `a walk loads no file of MapLibre ${engine().slice(0, 3).join(" ")}`);
  const small = page.getByRole("button", { name: "Make the map large" }).last();
  await small.click();
  await page.waitForTimeout(350);
  await shot(page, "opening-large");
  await page.locator(".chart[data-drawn]").waitFor({ state: "attached", timeout: 20_000 });
  say(engine().length > 0, "the large map loads MapLibre");
  await page.waitForTimeout(800);
  await shot(page, "large");
  await page.getByRole("button", { name: "Make the map small" }).click();
  await page.waitForTimeout(1200);
  say((await page.locator(".maplibregl-canvas").count()) === 0, "the large map is let go when it closes");
  say((await page.locator(".chart .pin").count()) === 1, "one arrow is left");
  await shot(page, "closed");
} finally {
  await browser.close();
}
process.exitCode = wrong.length ? 1 : 0;
