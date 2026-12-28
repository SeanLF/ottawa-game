import { brakeOf, modelMass, turnOf } from "../contracts/vehicles.ts";
export const KIND = {
    plain: 0,
    sign: 32,
    glass: 64,
    inside: 80,
    turn: 96,
    beacon: 96,
    paint: 128,
    chrome: 150,
    lamp: 191,
    brake: 255,
  },
  BRAKE = KIND.brake / 255,
  AMBER = KIND.beacon / 255,
  LAMP = KIND.lamp / 255,
  AMBER_MARK = KIND.beacon,
  LAMP_MARK = KIND.lamp;
export type LampRole = "brake" | "turn" | "beacon";
interface Painted {
  getAttribute: (
    name: string,
  ) => { count: number; getW: (k: number) => number; setW: (k: number, v: number) => void } | undefined;
}
const hasRow = (id: string): boolean => modelMass(id) !== undefined;
const isAmber = (alpha: number): boolean => Math.abs(alpha - AMBER) < 0.03;
export const lampRole = (id: string, alpha: number): LampRole | undefined => {
  if (alpha >= 0.95) return brakeOf(id) || !hasRow(id) ? "brake" : undefined;
  if (isAmber(alpha)) {
    if (!hasRow(id)) return undefined;
    return turnOf(id) ? "turn" : "beacon";
  }
  return undefined;
};
export const markLamps = <G extends Painted>(g: G, id: string, drawer: "road" | "transit"): G => {
  const color = g.getAttribute("color");
  if (!color) return g;
  for (let k = 0; k < color.count; k += 1) {
    const alpha = color.getW(k),
      role = lampRole(id, alpha);
    if (alpha >= 0.95) {
      if (role !== "brake") color.setW(k, 0);
    } else if (isAmber(alpha) && drawer === "transit" && role !== "turn") color.setW(k, 0);
  }
  return g;
};
