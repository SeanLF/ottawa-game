export const whole = <T extends object>(
  held: T,
  draw: () => void,
  after: (error: unknown) => void = () => undefined,
): void => {
  const before = { ...held };
  try {
    draw();
  } catch (error) {
    Object.assign(held, before);
    after(error);
    throw error;
  }
};
