/** A place to sit in the city: the middle of the seat itself, and the way one looks from it. */
export interface Seat {
  x: number;
  y: number;
  z: number;
  face: number /** The view goes another way than his body when he sits down: so far to the left of it. */;
  looks?: number /** How far below it his feet stand, when that is not the floor he comes from. */;
  high?: number;
  on?: Aboard;
}
/** The seat is on something that drives. `goes` brings it to where it is in this frame, before he and the camera are placed; `gone` ends the ride. He goes on foot by `step`, over the middle line of the car at `mid`; `floor` is where his feet are up there, `road` where the wheels are. */
export interface Aboard {
  goes: (dt: number) => void;
  gone: boolean;
  says: string /** What it is, when it stands beside something else that he could take. */;
  what?: string /** He stands there. */;
  stands: boolean;
  step: Spot;
  mid: Spot;
  side: 1 | -1;
  floor: number;
  road: number;
  dx: number;
  dy: number;
  v: number /** It has doors, and whether they stand open at a stop. While they are shut he gets off only when he asks twice. */;
  open?: boolean /** What is said of the stop it goes to, and the next one where he can get off. */;
  next?: string;
  out?: string /** He pushes to walk against shut doors. */;
  tries?: boolean /** Called again and again while it is offered to him, so that it waits. */;
  holds?: () => void /** He can take it from its driver: what the notice says, and the deed. */;
  takes?: {
    direct?: true;
    says: string;
    go: () => void;
  } /** He drives it: how much faster he wants to go, from 1 to -1, the brake. */;
  wish?: number;
  steer?: number;
  align?: true;
  camera?: "walk" | "boat" | "launch" | "cutter";
  land?: () => Spot & { z: number } /** Rings its gong, or does what `ringing` says. */;
  rings?: () => void;
  ringing?: string /** What getting off is called there. */;
  leaves?: string;
}
export interface Spot {
  x: number;
  y: number;
}
/** Whoever puts seats into the city says which are near a place, and where somebody sits already. */
export interface Bank {
  near: (
    x: number,
    y: number,
    /** Metres, when it is not only the seats at his hand. */ far?: number,
  ) => Iterable<Seat>;
  sat?: () => Iterable<Spot>;
}
/** Everybody in the city sits this high over the floor. */
export const SITS = 0.45;
export const banks = new Map<string, Bank>();
/** What the page must know of it before he sits: whether a seat is offered to him. */
export const offered = {
  now: false,
  seated: false,
  /** He rides along on something, so nothing on the street minds him. */ carried: false,
  /** He is in it and looks out with his own eyes. */ within: false,
  /** He is on his way into it, so it stops for him. */ boards: false,
  /** Something that stands only for a moment is offered: it goes before what he could take. */ ride: false,
  /** There is something that he could take. */ prize: false,
  /** What the other key says of the bus or tram that is there as well. */ second: null as string | null,
  /** The place beside a driver that he can have with the other key. */ fare: null as (() => Seat) | null,
  /** The law takes him down from what he rides along on. */ off: false,
};

const HANDS = ["take", "bail", "invite", "use", "lace", "lift", "shop", "drink", "sit", "wait", "leave", "reload"];
/** What a tap of the hand button tries, in this order: it does what the notice on the screen says, and in a seat it lets him up. */
export const taps = ({ now, seated }: { now: boolean; seated: boolean }): string[] =>
  now || seated ? ["sit", ...HANDS.filter((a) => a !== "sit")] : HANDS;
