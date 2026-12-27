/** What the day dresses him in, over whatever he had on: until he chooses something else that same day. */
export const feasts = () => {
  let was: string | null = null,
    chose = false;
  return (day: boolean, costume: string): boolean => {
    if (!day) {
      was = costume;
      chose = false;
      return false;
    }
    was ??= costume;
    if (costume !== was) chose = true;
    return !chose;
  };
};
export const dressed = feasts();
