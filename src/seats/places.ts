/** A place to sit in the city: the middle of the seat itself, and the way one looks from it. */
export interface Seat { x: number; y: number; z: number; face: number; /** How far below it his feet stand, when that is not the floor he comes from. */ high?: number }
export interface Spot { x: number; y: number }
/** Whoever puts seats into the city says which are near a place, and where somebody sits already. */
export interface Bank { near: (x: number, y: number) => Iterable<Seat>; sat?: () => Iterable<Spot> }
/** Everybody in the city sits this high over the floor. */
export const SITS = 0.45;
export const banks = new Map<string, Bank>();
/** What the page must know of it before he sits: whether a seat is offered to him. */
export const offered = { now: false, seated: false };

const HANDS = ["take", "use", "lace", "sit", "reload"];
/** What a tap of the hand button tries, in this order: it does what the notice on the screen says, and in a seat it lets him up. */
export const taps = ({ now, seated }: { now: boolean; seated: boolean }): string[] => (now || seated ? ["sit", ...HANDS.filter((a) => a !== "sit")] : HANDS);
