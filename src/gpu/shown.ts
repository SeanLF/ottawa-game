const FINEST = 2,
  MOST = 5.2e6;
export const shownAt = (drawn: number, area: number, screen: number, desk: boolean): number =>
  desk && drawn >= 1 ? Math.max(drawn, Math.min(screen, FINEST, Math.sqrt(MOST / area))) : drawn;
