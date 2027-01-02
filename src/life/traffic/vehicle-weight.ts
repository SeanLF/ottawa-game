import { fleetMass, modelMass, riderMass } from "../../base/contracts/vehicles.ts";

export { pushShare as share } from "../../base/contracts/vehicles.ts";

export const seat: { of: () => { ride: string; model: string } | null } = { of: () => null };
export const lost: { ride: string | null; kilos: number } = { ride: null, kilos: 0 };
export const weightOf = (
  ride: string | null,
  model = seat.of()?.ride === ride ? seat.of()?.model : undefined,
): number => (modelMass(model) ?? riderMass(ride ?? "walk")) - (ride !== null && ride === lost.ride ? lost.kilos : 0);
export const heft = ({ fleet, model }: { fleet: string; model: string }): number =>
  modelMass(model) ?? fleetMass(fleet);
