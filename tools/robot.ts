import { chromium, type Browser, type Page } from "playwright";
import sharp from "sharp";
import { consoleError, isPictureEmpty, samePixels, shareOfOneColour } from "./robot-read.ts";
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
