import type { Asked } from "./city-change-records.ts";

export type Fate = "sent" | "away" | "refused";
export interface Note {
  id: string;
  value: Extract<Asked, { kind: "wish" }>["value"] & object;
  jpeg: string | null;
}
interface Ways {
  send: (note: Note) => Promise<Fate>;
  read: () => Note[];
  write: (notes: Note[]) => void;
}
export interface Outbox {
  notes: readonly Note[];
  fate: Fate;
}
export const outbox = ({ send, read, write }: Ways) => {
  const ears = new Set<() => void>();
  let state: Outbox = { notes: read(), fate: "sent" },
    busy = false;
  const set = (more: Partial<Outbox>): void => {
    state = { ...state, ...more };
    if (more.notes) write([...state.notes]);
    ears.forEach((f) => {
      f();
    });
  };
  return {
    get: (): Outbox => state,
    on: (f: () => void) => {
      ears.add(f);
      return () => {
        ears.delete(f);
      };
    },
    post: async (note: Note): Promise<Fate> => {
      const fate = await send(note);
      set(fate === "away" ? { fate, notes: [...state.notes, note] } : { fate });
      return fate;
    },
    flush: async (there: (id: string) => boolean): Promise<void> => {
      if (busy || !state.notes.length) return;
      busy = true;
      try {
        for (const note of state.notes) {
          const fate = there(note.id) ? "sent" : await send(note);
          set(fate === "sent" ? { fate, notes: state.notes.filter((n) => n.id !== note.id) } : { fate });
          if (fate === "away") break;
        }
      } finally {
        busy = false;
      }
    },
  };
};
