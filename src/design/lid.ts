/** str8 asks for up to 1.5 GB of headroom on a few outlines and does without when refused, with the same result. WebAssembly never gives memory back, and str8 has no setting for it. */
export const lid = (megabytes: number) => {
  const { grow } = WebAssembly.Memory.prototype,
    most = megabytes * 16;
  let refused = 0;
  WebAssembly.Memory.prototype.grow = function (pages) {
    if (this.buffer.byteLength / 65536 + pages <= most) return grow.call(this, pages);
    refused += 1;
    throw new RangeError(`no more than ${megabytes} MB`);
  };
  return () => refused;
};
export const PLANNER = 32;
