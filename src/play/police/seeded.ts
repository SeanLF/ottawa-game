export const seeded = (n: number): (() => number) => {
  let a = n * 7919 + 13;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
};
