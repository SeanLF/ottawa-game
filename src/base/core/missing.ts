export const missing =
  (what: string) =>
  (why: unknown): null => {
    console.warn(`${what} did not arrive`, String(why));
    return null;
  };
