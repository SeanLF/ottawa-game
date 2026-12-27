import table from "./hours.json" with { type: "json" };

const along = (hours: readonly number[], hour: number): number => {
  const h = ((hour % 24) + 24) % 24,
    k = Math.floor(h);
  return hours[k] + (hours[(k + 1) % 24] - hours[k]) * (h - k);
};
/** How full the halls are, from 0 to 1: by the hour of the day and the month. Unlike the streets they are fullest in December. */
export const full = (hour: number, month: number): number => along(table.hours, hour) * table.months[month - 1];
/** How many of those who eat in the food court are there: most at noon and in the evening, few in the morning. */
export const eats = (hour: number, month: number): number => along(table.meals, hour) * table.months[month - 1];
