export const clear = (): Element | "clipping-ancestors" =>
  document.querySelector(".inset-safe") ?? "clipping-ancestors";
