import { PUBLIC } from "../../base/core/public-paths.ts";
import { aside } from "../browser-page/new-build-check.ts";
import { HERE, read, unpack } from "./save-handover.ts";

const PATIENCE = 1500,
  STUCK = 3000,
  GONE = 1500,
  PAINT = 300,
  HAND = /^#hand=([\w-]{36})$/;
const here = (): string => location.pathname + location.search;
const post = (path: string) => fetch(path, { method: "POST", signal: AbortSignal.timeout(PATIENCE) });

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
export const arrive = async (): Promise<boolean> => {
  const id = PUBLIC ? undefined : HAND.exec(location.hash)?.[1];
  if (id) history.replaceState(null, "", here());
  if (new URLSearchParams(location.search).has("still")) return true;
  if (!id && location.protocol === "https:" && again()) await renew();
  if (id && !(await taken(id))) {
    location.replace(aside(here(), location));
    return false;
  }
  localStorage.setItem(HERE, String(Date.now()));
  return true;
};
