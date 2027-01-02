import type { Live } from "../../base/core/calendar.ts";

const warm = new Intl.NumberFormat("en-CA", { style: "unit", unit: "celsius", maximumFractionDigits: 0 });
export const weatherLine = (now: Pick<Live, "says" | "degrees"> | null): string => {
  const says = now?.says?.trim(),
    degrees = now?.degrees;
  return [
    says && says[0].toUpperCase() + says.slice(1).toLowerCase(),
    degrees !== null && degrees !== undefined && warm.format(Math.round(degrees) + 0).replace(/(\d)°/, "$1 °"),
  ]
    .filter(Boolean)
    .join(", ");
};
