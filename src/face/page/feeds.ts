import type { Live } from "../../base/core/calendar.ts";

export const weatherNow = async (): Promise<Live | null> => {
  const r = await fetch("/weather");
  if (!r.ok) throw new Error(`/weather ${r.status}`);
  return r.json() as Promise<Live | null>;
};
