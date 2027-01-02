import { port } from "../../../base/core/system.ts";
import type { deckAt } from "../bridges/bridge-decks.ts";
import type { shutAt } from "../roads/road-closures.ts";
import type { spiralAt } from "../stairs/spiral-stairs.ts";
import type { terrain } from "./terrain.ts";

export const ground = port<
  ReturnType<typeof terrain> & { deck: typeof deckAt; on: typeof spiralAt; shut: typeof shutAt }
>("ground");
