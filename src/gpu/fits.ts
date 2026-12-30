export const fits = (width: number, height: number, most: number): number =>
  width === height && width > most ? most : width;
