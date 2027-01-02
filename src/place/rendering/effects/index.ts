import { burst } from "./burst.ts";
import type { Effect } from "./told.ts";

export const effects: Readonly<Record<string, Effect | undefined>> = { burst };
