import { aside } from "../news.ts";
import { HERE, read, unpack } from "./hand.ts";

const PATIENCE = 1500, STUCK = 3000, GONE = 1500, PAINT = 300, HAND = /^#hand=([\w-]{36})$/;
const here = (): string => location.pathname + location.search;
const post = (path: string) => fetch(path, { method: "POST", signal: AbortSignal.timeout(PATIENCE) });

/** Safari can ignore a reload without a word, so a page that is still here after STUCK ms says so. */
export const moveOn = (busy: () => boolean, stuck: (step: string) => unknown): void => {
  if (busy()) return;
  location.reload();
  setTimeout(() => stuck("the reload did not happen"), STUCK);
};

const taken = async (id: string): Promise<boolean> => {
  try {
    const r = await post(`/city/hand/${id}`), got = r.ok ? read(await r.text()) : null;
    if (!got) return false;
    unpack(localStorage, got);
    sessionStorage.setItem("me", JSON.stringify(got.me));
    document.documentElement.style.cssText = got.kept.veil ?? "";
    return true;
  } catch (e) { console.warn("the hand-over is lost", String(e)); return false; }
};
const again = (): boolean => performance.getEntriesByType("navigation").some((n) => n instanceof PerformanceNavigationTiming && n.type === "reload");
/** Safari keeps the whole old city, 1 to 2 GB, when a tab is loaded again in the same process. It gives a tab a new process when it goes to another site, and ends the old one if the page was cross-origin isolated (the two headers in vite.config.ts), because only such a process is never kept for later. So a page that was loaded again goes over hop.html on the server's other name and straight back before it loads anything. It paints once before that, because a page that goes unpainted leaves the window white meanwhile. */
const renew = async (): Promise<void> => {
  const hop = aside("/hop.html", location);
  if (hop.startsWith(location.origin)) return;
  await new Promise<unknown>((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); setTimeout(done, PAINT); });
  location.replace(`${hop}#${encodeURIComponent(here())}|${encodeURIComponent(localStorage.getItem("veil") ?? "")}`);
  await new Promise((done) => { setTimeout(done, GONE); });
  console.warn("the hop to a new process did not happen");
};
/** The page before 25 December 2026 still changes its name at an update and hands its things over at the door. This goes when no such page is open any more. */
export const arrive = async (): Promise<boolean> => {
  const id = HAND.exec(location.hash)?.[1];
  if (id) history.replaceState(null, "", here());
  if (new URLSearchParams(location.search).has("still")) return true;
  if (!id && again()) await renew();
  if (id && !(await taken(id))) { location.replace(aside(here(), location)); return false; }
  localStorage.setItem(HERE, String(Date.now()));
  return true;
};
