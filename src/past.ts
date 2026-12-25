import { world } from "./world";

/** Whether the city of the 1890s stands: no engines, no phones, and horses in the street. */
export const past = (): boolean => (world.get().style as string) === "old";
