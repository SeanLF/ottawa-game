import rules from "./turf.json" with { type: "json" };

/** The room for grass and low plants, in sixteenths of a metre: none on ground that src/city/look.ts paves. `pave` and `drive` are the pictures of a block in RGBA, as large as `lawn`; `kerb` turns the red of `drive` into metres. */
export const turfOf = (lawn: Uint8Array, pave: ArrayLike<number>, drive: ArrayLike<number>, kerb: number): Uint8Array => lawn.map((room, k) => Math.min(room, Math.max(0, Math.round(16 * Math.max((0.50196 - pave[k * 4] / 255) * rules.pave, (drive[k * 4] / 255 - 0.50196) * kerb + rules.beside)))));
