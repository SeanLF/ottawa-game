const HEAD = 2.1;
export const footing = (ground: number | null, deck: number | null) =>
  deck !== null && (ground === null || deck - ground < HEAD) ? deck : ground;
