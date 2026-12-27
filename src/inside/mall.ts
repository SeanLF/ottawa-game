import { courted } from "./court.ts";
import { passed } from "./passage.ts";
import { opened, type Plan } from "./plan.ts";
import { washed } from "./washrooms.ts";

export const whole = (plan: Plan): Plan => courted(opened(passed(washed(plan))));
