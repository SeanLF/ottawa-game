import { devices, webkit } from "playwright";
import plan from "./coldstart.json" with { type: "json" };
import { type Cold, readCold, wrongCold } from "./coldstart-read.ts";
import { SLOW } from "./coldstart-slow.ts";

const base = process.argv[2] ?? "http://127.0.0.1:8489/",
  build = Number(process.env.BUILD ?? plan.build),
  { defaultBrowserType: _, ...device } = devices[plan.device],
  EARLY = `navigator.getGamepads = () => [];
localStorage.setItem("welcomed", "1");
Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });
${SLOW}(${JSON.stringify({ build, sample: plan.sample })});`,
  browser = await webkit.launch();
try {
  const page = await (await browser.newContext(device)).newPage();
  await page.addInitScript(EARLY);
  await page.goto(`${base}?${plan.query}`, { waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, {
    timeout: plan.wait * 1000,
  });
  await page.waitForTimeout(plan.watch * 1000);
  const [cold, end] = await page.evaluate(
      () => [(window as unknown as { __cold: Cold }).__cold, performance.now()] as const,
    ),
    read = readCold(cold, end, plan.most.dark),
    wrong = wrongCold(read, plan.most);
  console.log(JSON.stringify({ build, ...read }));
  for (const line of wrong) console.error(line);
  if (wrong.length) process.exitCode = 1;
} finally {
  await browser.close();
}
