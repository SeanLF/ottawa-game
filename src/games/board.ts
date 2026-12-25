export interface Count { says: string; value: number; tone?: string }
export interface Leaves { now: number; of: number; fades: number; why: string }
/** The card at the end of a round. */
export interface End { title: string; facts: readonly { says: string; value: string }[]; note?: string }
export interface Board { hearts?: readonly [left: number, of: number]; leaves?: Leaves; arrows?: readonly number[]; counts: readonly Count[]; /** What the buttons do now, shown for a moment. */ keys?: readonly { action: string; says: string }[]; sight: "off" | "hip" | "aim" | "scope"; hits: number; hurts: number; line: string; again: boolean; dims?: boolean; /** Large, in the middle: how it ended for him. */ title?: string; /** Under it: what he has to pay. */ owes?: readonly { says: string; value: string; aside?: boolean }[]; hit?: "body" | "head" | "down"; drained?: boolean; end?: End }
