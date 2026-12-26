import { courted } from "./court.ts";
import { passed } from "./passage.ts";
import { opened, type Plan } from "./plan.ts";
import { washed } from "./washrooms.ts";

/** The plan of the city server as he walks in it: with washrooms, the way to the bridge and the headquarters, the daylight over the openings, and the tables of the food court. */
export const whole = (plan: Plan): Plan => courted(opened(passed(washed(plan))));
