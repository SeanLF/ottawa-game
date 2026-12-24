export interface Shore { deck: (x: number, y: number) => number | null; at?: (x: number, y: number) => { wet?: (x: number, y: number) => number | null } | undefined }
export const dry = (land: Shore, x: number, y: number): boolean => (land.at?.(x, y)?.wet?.(x, y) ?? null) === null || land.deck(x, y) !== null;
