import { PUBLIC } from "../ways.ts";

declare const __REPO__: string;
/** The address of the public code, from the setting REPO of the build. Without it the page does not offer to ask for a change. */
export const REPO = typeof __REPO__ === "undefined" ? "" : __REPO__.replace(/\/+$/, "");
export const asks = !PUBLIC || REPO !== "";
export interface Spot { place: string; city: string; month: string; hour: number; x: number; y: number; link: string }
const clock = (hour: number): string => { const m = Math.floor(hour * 60 + 1e-6) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
/** A new issue on GitHub that already says where he stands, in which city and at what time. */
export const issueOf = (repo: string, { place, city, month, hour, x, y, link }: Spot): string => {
  const where = place || "Ottawa", body = ["What should change here?", "", "", "---", `Place: ${where} (${Math.round(x)}, ${Math.round(y)})`, `City: ${city}`, `Time: ${month}, ${clock(hour)}`, `Link: ${link}`].join("\n");
  return `${repo}/issues/new?${new URLSearchParams({ title: `${where}: `, body })}`;
};
