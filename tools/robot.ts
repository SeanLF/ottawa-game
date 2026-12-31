import { chromium, type Browser, type Locator, type Page } from "playwright";
import sharp from "sharp";
import { consoleError, isPictureEmpty, samePixels, shareOfOneColour, tabsWrong } from "./robot-read.ts";
import plan from "./robot.json" with { type: "json" };

const base = (process.argv[2] ?? "http://127.0.0.1:8670/").replace(/\/?$/, "/"),
  fixed = (still: boolean): string => {
    const parts = [
      ...(still ? ["still"] : []),
      `style=${plan.style}`,
      `hour=${plan.hour}`,
      `month=${plan.month}`,
      `x=${plan.place.x}`,
      `y=${plan.place.y}`,
      `lift=${plan.place.lift}`,
      `look=${plan.place.look}`,
    ];
    return `${base}?${parts.join("&")}`;
  },
  browserFlags = ["--enable-unsafe-webgpu", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"];

interface Session {
  browser?: Browser;
  page?: Page;
  errors: string[];
}
const openPage = async (session: Session, url: string): Promise<Page> => {
  if (!session.browser)
    session.browser = await chromium.launch({ headless: true, channel: "chromium", args: browserFlags });
  if (!session.page) {
    const context = await session.browser.newContext({ viewport: plan.viewport }),
      page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem("welcomed", "1"));
    page.on("console", (message) => {
      const wrong = consoleError({ type: message.type(), text: message.text(), url: message.location().url });
      if (wrong) session.errors.push(wrong);
    });
    page.on("pageerror", (error) => {
      const wrong = consoleError({ type: "pageerror", text: String(error) });
      if (wrong) session.errors.push(wrong);
    });
    session.page = page;
  }
  await session.page.goto(url, { waitUntil: "commit", timeout: plan.wait.open * 1000 });
  await session.page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, {
    timeout: plan.wait.open * 1000,
  });
  return session.page;
};
const picture = async (page: Page): Promise<Uint8Array> => {
  const png = await page
      .locator("canvas")
      .first()
      .screenshot({ timeout: plan.wait.open * 1000 }),
    { data } = await sharp(png)
      .resize(plan.shrink.width, plan.shrink.height, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
  return data;
};
const errorsSince = (session: Session, mark: number): string => {
  const fresh = session.errors.slice(mark);
  return fresh.length ? fresh.join("; ") : "";
};
const openMenu = async (page: Page, menu: Locator, timeout: number): Promise<void> => {
  try {
    await page.getByRole("button", { name: "Menu", exact: true }).click({ timeout });
    await menu.waitFor({ state: "visible", timeout });
  } catch {
    throw new Error("the menu did not open from the Menu button");
  }
};
const checkTabs = async (menu: Locator): Promise<void> => {
  const tabs = await menu
    .getByRole("tab")
    .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label") ?? one.textContent?.trim() ?? ""));
  const problem = tabsWrong(plan.tabs, tabs);
  if (problem) throw new Error(problem);
};
const closeMenu = async (menu: Locator, timeout: number): Promise<void> => {
  try {
    if (await menu.isVisible()) {
      await menu.getByRole("button", { name: "Close", exact: true }).click({ timeout });
      await menu.waitFor({ state: "hidden", timeout });
    }
  } catch {
    throw new Error("the menu did not close");
  }
};
const openTab = async (menu: Locator, name: string, timeout: number): Promise<void> => {
  try {
    await menu.getByRole("tab", { name, exact: true }).click({ timeout });
    await menu.getByRole("tab", { name, exact: true, selected: true }).waitFor({ timeout });
  } catch {
    throw new Error(`the menu tab ${name} did not open`);
  }
};
const openEveryMenuTab = async (
  session: Session,
  page: Page,
  menu: Locator,
  mark: number,
  timeout: number,
): Promise<void> => {
  await openMenu(page, menu, timeout);
  await checkTabs(menu);
  for (const name of plan.tabs) {
    await openTab(menu, name, timeout);
    await page.waitForTimeout(plan.wait.tab * 1000);
    const problem = errorsSince(session, mark);
    if (problem) throw new Error(problem);
  }
};
const steps: Record<string, (session: Session) => Promise<void>> = {
  open: async (session) => {
    const page = await openPage(session, fixed(true));
    await page.waitForTimeout(plan.wait.settle * 1000);
    const wrong = errorsSince(session, 0);
    if (wrong) throw new Error(wrong);
    const pixels = await picture(page),
      share = shareOfOneColour(pixels, 3);
    if (isPictureEmpty(pixels, 3, plan.limits.empty))
      throw new Error(
        `picture is empty: ${(share * 100).toFixed(1)}% one colour, limit ${(plan.limits.empty * 100).toFixed(1)}%`,
      );
  },
  alive: async (session) => {
    if (!session.page) throw new Error("the page did not open");
    const mark = session.errors.length,
      page = await openPage(session, fixed(false));
    await page.waitForTimeout(plan.wait.settle * 1000);
    const before = await picture(page),
      wrong = errorsSince(session, mark);
    if (wrong) throw new Error(wrong);
    await page.waitForTimeout(plan.wait.apart * 1000);
    const after = await picture(page);
    if (samePixels(before, after))
      throw new Error(`picture is frozen: two screenshots ${plan.wait.apart}s apart are the same in every pixel`);
  },
  menu: async (session) => {
    if (!session.page) throw new Error("the page did not open");
    const mark = session.errors.length,
      page = session.page,
      wait = plan.wait.menu * 1000,
      menu = page.getByRole("dialog").first();
    let wrong = "";
    try {
      await openEveryMenuTab(session, page, menu, mark, wait);
    } catch (error) {
      wrong = error instanceof Error ? error.message : String(error);
    }
    try {
      await closeMenu(menu, wait);
    } catch (error) {
      const problem = error instanceof Error ? error.message : String(error);
      wrong = wrong ? `${wrong}; ${problem}` : problem;
    }
    const problem = errorsSince(session, mark);
    if (problem) wrong = wrong ? `${wrong}; ${problem}` : problem;
    if (wrong) throw new Error(wrong);
  },
  map: async (session) => {
    if (!session.page) throw new Error("the page did not open");
    const mark = session.errors.length,
      page = session.page,
      wait = plan.wait.map * 1000,
      large = page.locator('[role="region"][aria-label="Map"][data-map="large"]'),
      small = page.locator('[role="region"][aria-label="Map"][data-map="small"]');
    let wrong = "";
    try {
      try {
        await page.getByRole("button", { name: "Make the map large", exact: true }).click({ timeout: wait });
        await large.waitFor({ timeout: wait });
      } catch {
        throw new Error("the map did not open from the Make the map large button");
      }
      await page.waitForTimeout(plan.wait.settle * 1000);
      const problem = errorsSince(session, mark);
      if (problem) throw new Error(problem);
    } catch (error) {
      wrong = error instanceof Error ? error.message : String(error);
    }
    try {
      if ((await large.count()) > 0) {
        await page.getByRole("button", { name: "Make the map small", exact: true }).click({ timeout: wait });
      }
      await page.mouse.move(0, 0);
      await small.waitFor({ timeout: wait });
    } catch {
      wrong = wrong ? `${wrong}; the map did not close` : "the map did not close";
    }
    const problem = errorsSince(session, mark);
    if (problem) wrong = wrong ? `${wrong}; ${problem}` : problem;
    if (wrong) throw new Error(wrong);
  },
};

const session: Session = { errors: [] };
try {
  for (const name of plan.steps) {
    const started = performance.now();
    let wrong = "";
    try {
      const step = steps[name];
      if (!step) throw new Error(`unknown step ${name}`);
      await step(session);
    } catch (error) {
      wrong = error instanceof Error ? error.message : String(error);
    }
    console.log(
      JSON.stringify({
        step: name,
        ok: !wrong,
        ms: Math.round(performance.now() - started),
        wrong,
      }),
    );
    if (wrong) process.exitCode = 1;
  }
} finally {
  await session.browser?.close();
}
