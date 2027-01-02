export const forPeople = (name: string): string =>
  name
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/^[a-z]/, (first) => first.toUpperCase());
