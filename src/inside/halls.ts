import { type Blueprint, blueprint } from "./blueprint.ts";
import senate from "./halls/senate.json" with { type: "json" };

/** Every house in the city, besides the Rideau Centre, that he can walk into. */
export const HALLS: readonly Blueprint[] = [senate].map((h) => blueprint.parse(h));
