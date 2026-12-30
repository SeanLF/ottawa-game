const AT = "playing",
  KEPT = "small city",
  PULSE = "pulse",
  ENDINGS = "endings",
  LATE = 12 * 3600e3,
  DAYS = 7 * 86400e3,
  BEATS = 2000,
  MOST = 8,
  SOON = 180_000;
const since = (at: string | null): number => Date.now() - Number(at ?? 0);
export interface Ending {
  why: "graphics" | "page" | "update";
  at: number;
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
export const endings = (): Ending[] => {
  const all = read<Ending[]>(localStorage.getItem(ENDINGS), []);
  return Array.isArray(all) ? all : [];
};
const ended = (one: Ending): void => {
  localStorage.setItem(ENDINGS, JSON.stringify([...endings(), one].slice(-MOST)));
};
export const blinded = (): void => {
  ended(now("graphics"));
};
export const falling = (all: readonly Ending[], at: number): boolean =>
  all.filter((one) => one.why === "graphics" && at - one.at < SOON).length > 1;
export const renewed = (): void => {
  ended(now("update"));
};
export const small = (): void => {
  localStorage.setItem(KEPT, String(Date.now()));
};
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
