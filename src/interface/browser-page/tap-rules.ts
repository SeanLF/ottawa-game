const TOO_NEAR = 1.6;

export const ignoresTap = (told: boolean, view: string, game: string): boolean =>
  told || view === "photo" || game !== "none";
export const marked = (far: number): boolean => far > TOO_NEAR;
