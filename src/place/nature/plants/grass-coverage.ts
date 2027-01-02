import rules from "./grass-coverage.json" with { type: "json" };

export const turfOf = (lawn: Uint8Array, pave: ArrayLike<number>, drive: ArrayLike<number>, kerb: number): Uint8Array =>
  lawn.map((room, k) =>
    Math.min(
      room,
      Math.max(
        0,
        Math.round(
          16 * Math.max((0.50196 - pave[k] / 255) * rules.pave, (drive[k * 4] / 255 - 0.50196) * kerb + rules.beside),
        ),
      ),
    ),
  );
