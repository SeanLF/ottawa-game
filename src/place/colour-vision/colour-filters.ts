import type { Ease } from "../../base/contracts/ease.ts";

export const seen: Record<Exclude<Ease["colours"], "usual">, readonly number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const red = [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1],
  moved: typeof seen = { protan: red, deutan: red, tritan: [1, 0.7, 0, 0, 0, 0, 0, 0.7, 1] };
export const shift = (colours: Ease["colours"]): number[] =>
  colours === "usual"
    ? Array.from({ length: 9 }, () => 0)
    : Array.from({ length: 9 }, (_, n) => {
        const row = Math.floor(n / 3),
          column = n % 3;
        return [0, 1, 2].reduce(
          (sum, k) => sum + moved[colours][row * 3 + k] * (Number(k === column) - seen[colours][k * 3 + column]),
          0,
        );
      });
