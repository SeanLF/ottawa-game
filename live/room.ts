export interface Line {
  readyState: number;
  send: (says: string) => void;
}
export const OPEN = 1,
  MOST = 2000,
  EACH = 20;
export const countOf = (lines: readonly Line[], leaving?: Line): number =>
  lines.filter((l) => l !== leaving && l.readyState === OPEN).length;
const NEW = "new";
export const callAll = (lines: readonly Line[]): void => {
  for (const l of lines)
    if (l.readyState === OPEN)
      try {
        l.send(NEW);
      } catch {
        continue;
      }
};
export const isNews = (build: string, had: string | undefined): boolean => build !== "dev" && build !== had;
export const tellAll = (lines: readonly Line[], leaving?: Line): number => {
  const here = countOf(lines, leaving);
  for (const l of lines)
    if (l !== leaving && l.readyState === OPEN)
      try {
        l.send(String(here));
      } catch {
        continue;
      }
  return here;
};
