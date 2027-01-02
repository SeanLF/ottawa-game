interface Count {
  says: string;
  value: number;
  more?: number;
  tone?: string;
}
interface Leaves {
  now: number;
  of: number;
  fades: number;
  hidden: boolean;
  why: string;
}
export interface End {
  title: string;
  facts: readonly { says: string; value: string }[];
  note?: string;
  extra?: string;
  done?: () => void;
}
export interface Receipt {
  rows: readonly { says: string; dit?: string; value: string; aside?: boolean }[];
}
export interface Board {
  intro?: { title: string; lines: readonly string[]; done: () => void };
  task?: { says: string; time: string; leave: () => void };
  dot?: { x: number; y: number; level: number };
  capture?: {
    name: string;
    place: number;
    total: number;
    share: number;
    tone?: string;
  };
  court?: boolean;
  late?: boolean;
  ammo?: Readonly<Record<string, readonly [left: number, magazine: number]>>;
  hearts?: readonly [left: number, of: number];
  steel?: number;
  leaves?: Leaves;
  arrows?: readonly number[];
  bill?: { sum: number; last: string };
  counts: readonly Count[];
  keys?: readonly { action: string; says: string }[];
  sight: "off" | "hip" | "aim" | "scope";
  hits: number;
  hurts: number;
  line: string;
  again: boolean;
  dims?: boolean;
  title?: string;
  words?: string;
  asks?: readonly { action: string; says: string; note?: string }[];
  owes?: Receipt["rows"];
  mail?: Receipt["rows"];
  hit?: "body" | "head" | "down";
  drained?: boolean;
  end?: End;
}
