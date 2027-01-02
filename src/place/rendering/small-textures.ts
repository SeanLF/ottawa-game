export const smallOf = (name: string, spare: boolean, known: ReadonlySet<string>): string =>
  spare && known.has(name) ? `./scans/small/${name}.ktx2` : `./scans/${name}.webp`;
