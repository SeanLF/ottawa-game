export const lights: {
  now: readonly {
    x: number;
    y: number;
    tone?: string;
    name?: string;
    face?: number;
  }[];
  ring: {
    x: number;
    y: number;
    wide: number;
    much: number;
  } | null;
  close: boolean;
} = { now: [], ring: null, close: false };
