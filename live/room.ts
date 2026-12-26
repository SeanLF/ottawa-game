/** Who is here, and what the sky is told: the parts of the live server that need nothing of Cloudflare. */
export interface Line { readyState: number; send: (says: string) => void }
export const OPEN = 1, /** More open pages than this are not counted, so that nobody can fill the free share. */ MOST = 2000, /** From one network, which may be a school. */ EACH = 20;
export const countOf = (lines: readonly Line[], leaving?: Line): number => lines.filter((l) => l !== leaving && l.readyState === OPEN).length;
/** Says the number to everybody. A line that breaks meanwhile is somebody who has just left. */
export const tellAll = (lines: readonly Line[], leaving?: Line): number => {
  const here = countOf(lines, leaving);
  for (const l of lines) if (l !== leaving && l.readyState === OPEN) try { l.send(String(here)); } catch { continue; }
  return here;
};
