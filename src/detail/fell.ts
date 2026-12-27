const AT = "playing",
  KEPT = "small city",
  PULSE = "pulse",
  ENDINGS = "endings",
  LATE = 12 * 3600e3,
  DAYS = 7 * 86400e3,
  BEATS = 2000,
  MOST = 8;
const since = (at: string | null): number => Date.now() - Number(at ?? 0);
/** How a visit ended that he did not end: the browser took the graphics back, it ended the whole page, or a new version came. */
export interface Ending {
  why: "graphics" | "page" | "update";
  at: number /** Seconds the page was up, and seconds since the phone was last turned. */;
  up: number;
  turned: number | null;
}
const read = <T>(text: string | null, none: T): T => {
  try {
    return (JSON.parse(text ?? "null") as T | null) ?? none;
  } catch {
    return none;
  }
};
let began = Date.now(),
  turned: number | null = null;
const now = (why: Ending["why"]): Ending => {
  const at = Date.now();
  return {
    why,
    at,
    up: Math.round((at - began) / 1000),
    turned: turned === null ? null : Math.round((at - turned) / 1000),
  };
};
/** The last endings, on this device only. Without them a page that the browser ended and one that started itself again look the same. */
export const endings = (): Ending[] => {
  const all = read<Ending[]>(localStorage.getItem(ENDINGS), []);
  return Array.isArray(all) ? all : [];
};
const ended = (one: Ending): void => {
  localStorage.setItem(ENDINGS, JSON.stringify([...endings(), one].slice(-MOST)));
};
/** The graphics are gone, and the page is about to start again by itself. */
export const blinded = (): void => {
  ended(now("graphics"));
};
/** A new version is about to take the place of this one. */
export const renewed = (): void => {
  ended(now("update"));
};
/** From now on the city stays smaller for a week. */
export const small = (): void => {
  localStorage.setItem(KEPT, String(Date.now()));
};
/** iPadOS ends a page that takes too much memory and tells it nothing. So the page leaves a mark while it can be seen and takes it away when it goes: a mark that is still there means that the last visit ended by itself, and for a week the city stays smaller. */
export const watched = (handheld: boolean): boolean => {
  if (!handheld) return false;
  if (since(localStorage.getItem(AT)) < LATE) {
    small();
    const last = read<Ending | null>(localStorage.getItem(PULSE), null);
    if (last) ended(last);
  }
  localStorage.removeItem(PULSE);
  began = Date.now();
  addEventListener("orientationchange", () => {
    turned = Date.now();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") localStorage.setItem(PULSE, JSON.stringify(now("page")));
  }, BEATS);
  const mark = (): void => {
    if (document.visibilityState === "visible") localStorage.setItem(AT, String(Date.now()));
    else localStorage.removeItem(AT);
  };
  mark();
  document.addEventListener("visibilitychange", mark);
  addEventListener("pagehide", () => {
    localStorage.removeItem(AT);
  });
  addEventListener("pageshow", mark);
  return since(localStorage.getItem(KEPT)) < DAYS;
};
