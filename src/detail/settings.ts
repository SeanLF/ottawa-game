import { ease } from "../chrome/ease.ts";
import levels from "./levels.json" with { type: "json" };
import { watched } from "./fell.ts";
import { type Choice, first, sample } from "./rules.ts";

const query = new URLSearchParams(location.search);
const device = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};
export const handheld =
  navigator.maxTouchPoints > 1 &&
  (/Mac|iPhone|iPad|Android/.test(navigator.userAgent) || matchMedia("(hover: none)").matches);
export const lean = query.has("lean") || (!query.has("whole") && handheld);
/** A phone has a strong chip and few points to draw; a tablet has many points and, when it is older, little memory. */
export const phone = handheld && Math.min(screen.width, screen.height) < 500;
/** Whether the last visit ended by itself. */
export const fell = watched(handheld);
/** Memory comes before looks on everything held in a hand: an iPhone 15 Pro crashed with the whole pictures. */
export const spare = lean;
export const tablet = levels.tablet;
export const constrained = (): boolean => {
  const connection = device.connection;
  return !!connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
};
const chosen = (): Choice => (query.has("lean") ? "low" : query.has("whole") ? "high" : ease.get().detail);
const signals = () => ({
  memory: device.deviceMemory,
  threads: navigator.hardwareConcurrency,
  handheld,
  saveData: device.connection?.saveData,
});
let choice = chosen(),
  detail = first(choice, signals());
ease.on(() => {
  const next = chosen();
  if (next === choice) return;
  choice = next;
  detail = first(choice, signals());
});
export const detailChoice = () => choice;
export const detailLevel = () => detail.level;
export const quality = () => levels[fell && detail.level === "low" ? "least" : detail.level];
export const watching = (fps: number, seconds: number): void => {
  if (choice === "automatic" && !query.has("still")) detail = sample(detail, fps, seconds, handheld ? "low" : "high");
};
