export const STOREY = 2.5;
export const met = (his: number | null, foot: number | null | undefined): boolean =>
  his === null || foot === null || foot === undefined || Math.abs(foot - his) < STOREY;
export const over = (ground: number | null, deck: number | null, his: number, lift: number): number =>
  ground !== null && deck !== null && his > deck - STOREY ? Math.max(lift, his - ground) : lift;
