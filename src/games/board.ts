export interface Count { says: string; value: number }
export interface Board { hearts: readonly [left: number, of: number]; counts: readonly Count[]; sight: "off" | "hip" | "aim"; hits: number; hurts: number; line: string; again: boolean }
