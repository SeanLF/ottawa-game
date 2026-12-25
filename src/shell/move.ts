import { aside } from "../news.ts";
import { HERE, read, unpack } from "./hand.ts";

const PATIENCE = 1500, STUCK = 3000, HAND = /^#hand=([\w-]{36})$/;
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
/** The page before 25 December 2026 still changes its name at an update and hands its things over at the door. This goes when no such page is open any more. */
export const arrive = async (): Promise<boolean> => {
  const id = HAND.exec(location.hash)?.[1];
  if (id) history.replaceState(null, "", here());
  if (new URLSearchParams(location.search).has("still")) return true;
  if (id && !(await taken(id))) { location.replace(aside(here(), location)); return false; }
  localStorage.setItem(HERE, String(Date.now()));
  return true;
};
