const DESK = { finest: 2, most: 5.2e6 },
  PHONE = { finest: 2, most: 1.4e6 };
export const shownAt = (drawn: number, area: number, screen: number, desk: boolean): number => {
  const { finest, most } = desk ? DESK : PHONE;
  return drawn >= 1 ? Math.max(drawn, Math.min(screen, finest, Math.sqrt(most / area))) : drawn;
};
