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
