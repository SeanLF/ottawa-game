const flip = ([x, y, z]: number[]): number[] => [-x, y, z];
export interface Row {
  kind: string;
  at?: number[];
  turn?: number[];
  path?: number[][];
  faces?: number;
  mirror?: boolean;
  far?: boolean;
  r?: number;
  colour?: string;
}
export const mirrored = (rows: Row[]): Row[] =>
  rows.flatMap((row) => {
    if (!row.mirror) return [{ ...row, faces: row.faces ?? 1 }];
    const [rx = 0, ry = 0, rz = 0] = row.turn ?? [];
    return [
      { ...row, faces: row.faces ?? 1 },
      {
        ...row,
        at: row.at && flip(row.at),
        path: row.path?.map(flip),
        turn: [rx, -ry, -rz],
        faces: -(row.faces ?? 1),
      },
    ];
  });
