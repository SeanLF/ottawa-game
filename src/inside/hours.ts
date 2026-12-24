import table from "./hours.json" with { type: "json" };

/** How full the halls are, from 0 to 1: by the hour of the day and the month. Unlike the streets they are fullest in December. */
export const full = (hour: number, month: number): number => {
  const h = ((hour % 24) + 24) % 24, k = Math.floor(h), { hours, months } = table;
  return (hours[k] + (hours[(k + 1) % 24] - hours[k]) * (h - k)) * months[month - 1];
};
