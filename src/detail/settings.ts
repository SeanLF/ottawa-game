import { ease } from "../core/ease.ts";
import levels from "./levels.json" with { type: "json" };
import { watched } from "./fell.ts";
import { bounds, type Choice, first, sample } from "./rules.ts";

const query = new URLSearchParams(globalThis.location?.search ?? "");
const device = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};
export const handheld =
  navigator.maxTouchPoints > 1 &&
  (/Mac|iPhone|iPad|Android/.test(navigator.userAgent) || matchMedia("(hover: none)").matches);
export const phone = handheld && Math.min(screen.width, screen.height) < 500;
export const fell = watched(handheld);
export const spare = query.has("lean") || (!query.has("whole") && handheld);
export const phoneMax = levels.phone;
export const tablet = levels.tablet;
export const meshlets = levels.meshlets;
export const workerRest = spare ? tablet.workerRestMs : 8000;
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
export const still = (): string => (spare ? "alone" : quality().still);
export const watching = (fps: number, seconds: number): void => {
  if (choice === "automatic" && !query.has("still")) {
    detail = sample(detail, fps, seconds, bounds(signals()));
  }
};
