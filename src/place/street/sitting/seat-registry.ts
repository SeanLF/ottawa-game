export interface Seat {
  x: number;
  y: number;
  z: number;
  face: number;
  looks?: number;
  high?: number;
  on?: Aboard;
}
export interface Aboard {
  goes: (dt: number) => void;
  gone: boolean;
  says: string;
  what?: string;
  stands: boolean;
  step: Spot;
  mid: Spot;
  side: 1 | -1;
  floor: number;
  road: number;
  dx: number;
  dy: number;
  v: number;
  open?: boolean;
  next?: string;
  out?: string;
  tries?: boolean;
  holds?: () => void;
  takes?: {
    direct?: true;
    says: string;
    go: () => void;
  };
  wish?: number;
  steer?: number;
  align?: true;
  camera?: "walk" | "boat" | "launch" | "cutter";
  land?: () => Spot & { z: number };
  rings?: () => void;
  ringing?: string;
  leaves?: string;
}
export interface Spot {
  x: number;
  y: number;
}
export interface Bank {
  near: (x: number, y: number, far?: number) => Iterable<Seat>;
  sat?: () => Iterable<Seat & { own?: number; kind?: number; id?: string; size?: number; child?: boolean }>;
}
export const SITS = 0.45;
export const banks = new Map<string, Bank>();
export const lends = (name: string, bank: Bank): (() => void) => {
  let own = name;
  while (banks.has(own)) own += " again";
  banks.set(own, bank);
  return () => {
    banks.delete(own);
  };
};
export const offered = {
  now: false,
  seated: false,
  carried: false,
  within: false,
  boards: false,
  ride: false,
  prize: false,
  second: null as string | null,
  fare: null as (() => Seat) | null,
  off: false,
};

const HANDS = ["take", "bail", "invite", "use", "lace", "lift", "shop", "drink", "sit", "wait", "leave", "reload"];
export const taps = ({ now, seated }: { now: boolean; seated: boolean }): string[] =>
  now || seated ? ["sit", ...HANDS.filter((a) => a !== "sit")] : HANDS;
