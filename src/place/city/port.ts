import { port } from "../../base/core/system.ts";
import type { deckAt } from "../bridge/decks";
import type { shutAt } from "../road/shut";
import type { spiralAt } from "../stairs/spirals";
import type { terrain } from "./terrain";

export const ground = port<
  ReturnType<typeof terrain> & { deck: typeof deckAt; on: typeof spiralAt; shut: typeof shutAt }
>("ground");
