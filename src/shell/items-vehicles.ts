import vehicles from "../contracts/vehicles.json" with { type: "json" };
import traffic from "../traffic/traffic.json" with { type: "json" };
import type { Exhibit } from "./items-layout.ts";
import type { Source } from "./items-source.ts";

type Models = Record<string, { mass: number }>;
const models = vehicles.models as Models,
  massOf = (ride: string): number => {
    if (ride in models) return models[ride].mass;
    if (ride in vehicles.riders) {
      const value = vehicles.riders[ride as keyof typeof vehicles.riders];
      return typeof value === "number" ? value : models[value].mass;
    }
    for (const section of Object.values(traffic))
      if (section && typeof section === "object" && "kinds" in section) {
        const kinds = section.kinds as Record<string, number> | undefined;
        if (kinds && ride in kinds) return 1000;
      }
    return 1000;
  },
  sizeOf = (mass: number): [height: number, radius: number] => {
    const height = mass < 200 ? 1.4 : mass < 2000 ? 1.8 : mass < 10000 ? 3 : 4.2;
    return [height, height * 0.6];
  },
  vehicleOf = (kind: string): Exhibit => {
    const [height, radius] = sizeOf(massOf(kind));
    return {
      id: `vehicle:${kind}`,
      name: kind.replaceAll("-", " "),
      kind,
      group: "Vehicles",
      source: "vehicle",
      height,
      radius,
    };
  },
  trafficKinds = Object.values(traffic).flatMap((section) =>
    section && typeof section === "object" && "kinds" in section
      ? Object.keys((section as { kinds?: Record<string, number> }).kinds ?? {})
      : [],
  ),
  kinds = [...new Set([...Object.keys(models), ...Object.keys(vehicles.riders), ...trafficKinds])].sort();

export const vehicleSource: Source = {
  name: "vehicle",
  list: async () => kinds.map(vehicleOf),
};
