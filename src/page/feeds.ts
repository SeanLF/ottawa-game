import type { Live } from "../core/calendar";

/** What the weather office says about Ottawa now. The server asks once for everybody. */
export const weatherNow = async (): Promise<Live | null> => {
  const r = await fetch("/weather");
  if (!r.ok) throw new Error(`/weather ${r.status}`);
  return r.json() as Promise<Live | null>;
};
