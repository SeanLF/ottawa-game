import rows from "./copper.json" with { type: "json" };

export interface Ageing {
  colour: readonly number[];
  green: number;
}
export const copperOf = (age: number): Ageing => {
  const stops = rows.stops;
  if (age <= stops[0]!.age) return { colour: stops[0]!.colour, green: stops[0]!.green };
  for (let k = 1; k < stops.length; k += 1) {
    const before = stops[k - 1]!,
      after = stops[k]!;
    if (age <= after.age) {
      const t = (age - before.age) / (after.age - before.age);
      return {
        colour: before.colour.map((v, i) => v + (after.colour[i]! - v) * t),
        green: before.green + (after.green - before.green) * t,
      };
    }
  }
  const last = stops.at(-1)!;
  return { colour: last.colour, green: last.green };
};
