import type { Effect } from "./told";
import { burst } from "./burst";

export const effects: Readonly<Record<string, Effect | undefined>> = { burst };
