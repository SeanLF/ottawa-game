import { burst } from "./burst.ts";
import type { Effect } from "./effect-inputs.ts";

export const effects: Readonly<Record<string, Effect | undefined>> = { burst };
