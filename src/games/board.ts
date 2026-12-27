interface Count {
  says: string;
  value: number /** What he has besides. */;
  more?: number;
  tone?: string;
}
interface Leaves {
  now: number;
  of: number;
  fades: number;
  why: string;
}
/** The card at the end of a round. */
export interface End {
  title: string;
  facts: readonly { says: string; value: string }[];
  note?: string;
  extra?: string;
  done?: () => void;
}
/** What stands on the receipt, in both official languages. */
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
  } /** He stands before a judge, who has to be seen. */;
  court?: boolean /** He died of old age: he is shown once more. */;
  late?: boolean /** Rounds left for each gun, and what one magazine of it holds. */;
  ammo?: Readonly<Record<string, readonly [left: number, magazine: number]>>;
  hearts?: readonly [left: number, of: number] /** What is left of what he drives, out of a hundred. */;
  steel?: number;
  leaves?: Leaves;
  arrows?: readonly number[] /** What it will cost him if they get him now, and what came last. */;
  bill?: { sum: number; last: string };
  counts: readonly Count[] /** What the buttons do now, shown for a moment. */;
  keys?: readonly { action: string; says: string }[];
  sight: "off" | "hip" | "aim" | "scope";
  hits: number;
  hurts: number;
  line: string;
  again: boolean;
  dims?: boolean /** Large, in the middle: how it ended for him. */;
  title?: string /** Under it, one sentence. */;
  words?: string /** What he can answer. */;
  asks?: readonly { action: string; says: string; note?: string }[] /** Under it: what he has to pay. */;
  owes?: Receipt["rows"] /** The receipt for a chase he got away from: it comes by mail. */;
  mail?: Receipt["rows"];
  hit?: "body" | "head" | "down";
  drained?: boolean;
  end?: End;
}
