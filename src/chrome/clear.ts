/** The part of the screen that no island and no bar of a phone covers. Whatever floats over the page is portalled out of it and has to be told. */
export const clear = (): Element | "clipping-ancestors" =>
  document.querySelector(".inset-safe") ?? "clipping-ancestors";
