import table from "./hours.json" with { type: "json" };

const along = (hours: readonly number[], hour: number): number => {
  const h = ((hour % 24) + 24) % 24,
    k = Math.floor(h);
  return hours[k] + (hours[(k + 1) % 24] - hours[k]) * (h - k);
};
export const full = (hour: number, month: number): number => along(table.hours, hour) * table.months[month - 1];
export const eats = (hour: number, month: number): number => along(table.meals, hour) * table.months[month - 1];
