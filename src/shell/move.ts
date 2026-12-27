import { aside } from "../page/news.ts";
import { HERE, read, unpack } from "./hand.ts";
import { PUBLIC } from "../core/ways.ts";

const PATIENCE = 1500,
  STUCK = 3000,
  GONE = 1500,
  PAINT = 300,
  HAND = /^#hand=([\w-]{36})$/;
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
    const r = await post(`/city/hand/${id}`),
      got = r.ok ? read(await r.text()) : null;
    if (!got) return false;
    unpack(localStorage, got);
    sessionStorage.setItem("me", JSON.stringify(got.me));
    return true;
  } catch (e) {
    console.warn("the hand-over is lost", String(e));
    return false;
  }
};
const again = (): boolean =>
  performance
    .getEntriesByType("navigation")
    .some((n) => n instanceof PerformanceNavigationTiming && n.type === "reload");
/** Safari keeps the whole old city, 1 to 2 GB, when a tab is loaded again in the same process. It gives a tab a new process between a page that is cross-origin isolated (the two headers in vite.config.ts) and one that is not, and ends the old one. So a page that was loaded again goes over hop.html, which has no such headers, and straight back before it loads anything. One name all the way: with two, Safari asks him about each. It paints once before that, because a page that goes unpainted leaves the window white meanwhile. */
const renew = async (): Promise<void> => {
  await new Promise<unknown>((done) => {
    requestAnimationFrame(() => requestAnimationFrame(done));
    setTimeout(done, PAINT);
  });
  location.replace(`${PUBLIC && !import.meta.env.DEV ? "/hop" : "/hop.html"}#${encodeURIComponent(here())}`);
  await new Promise((done) => {
    setTimeout(done, GONE);
  });
  console.warn("the hop to a new process did not happen");
};
/** The page before 25 December 2026 still changes its name at an update and hands its things over at the door. This goes when no such page is open any more. */
export const arrive = async (): Promise<boolean> => {
  const id = PUBLIC ? undefined : HAND.exec(location.hash)?.[1];
  if (id) history.replaceState(null, "", here());
  if (new URLSearchParams(location.search).has("still")) return true;
  if (!id && location.protocol === "https:" && again()) await renew(); // over http Safari asks before every step, and his answer counts as a reload
  if (id && !(await taken(id))) {
    location.replace(aside(here(), location));
    return false;
  }
  localStorage.setItem(HERE, String(Date.now()));
  return true;
};
