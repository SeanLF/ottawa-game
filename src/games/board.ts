export interface Count { says: string; value: number }
export interface Leaves { now: number; of: number; fades: number; why: string }
export interface Board { hearts?: readonly [left: number, of: number]; leaves?: Leaves; arrows?: readonly number[]; counts: readonly Count[]; sight: "off" | "hip" | "aim"; hits: number; hurts: number; line: string; again: boolean; dims?: boolean }
