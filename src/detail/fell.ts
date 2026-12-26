const AT = "playing", KEPT = "small city", LATE = 12 * 3600e3, DAYS = 7 * 86400e3;
const since = (at: string | null): number => Date.now() - Number(at ?? 0);
/** From now on the city stays smaller for a week. */
export const small = (): void => { localStorage.setItem(KEPT, String(Date.now())); };
/** iPadOS ends a page that takes too much memory and tells it nothing. So the page leaves a mark while it can be seen and takes it away when it goes: a mark that is still there means that the last visit ended by itself, and for a week the city stays smaller. */
export const watched = (handheld: boolean): boolean => {
  if (!handheld) return false;
  if (since(localStorage.getItem(AT)) < LATE) small();
  const mark = (): void => { if (document.visibilityState === "visible") localStorage.setItem(AT, String(Date.now())); else localStorage.removeItem(AT); };
  mark();
  document.addEventListener("visibilitychange", mark);
  addEventListener("pagehide", () => { localStorage.removeItem(AT); });
  addEventListener("pageshow", mark);
  return since(localStorage.getItem(KEPT)) < DAYS;
};
