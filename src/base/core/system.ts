import type { Step } from "./frame-phases.ts";

export interface Port<T> {
  readonly port: string;
  readonly holds?: T;
}
export const port = <T>(name: string): Port<T> => ({ port: name });
export type Needs = Record<string, Port<unknown>>;
export type Got<N extends Needs> = { [K in keyof N]: N[K] extends Port<infer T> ? T : never };

export interface System<N extends Needs, M, G> {
  readonly name: string;
  readonly after: number;
  readonly kept: string;
  readonly needs: N;
  readonly gives: Port<G>;
  offer: (made: { readonly now: M | null }) => G;
  make: (got: Got<N>) => Promise<M>;
  steps: (given: G) => readonly Step[];
}

export interface Made<M, G> {
  readonly now: M | null;
  readonly port: G;
  readonly steps: readonly Step[];
}

export const assembly = (
  start: <M>(name: string, after: number, make: () => Promise<M>) => { readonly now: M | null },
) => {
  const given = new Map<Port<unknown>, unknown>(),
    wanted: [need: Port<unknown>, by: string][] = [];
  const give = <T>(to: Port<T>, it: T): void => {
    if (given.has(to)) throw new Error(`two givers of ${to.port}`);
    given.set(to, it);
  };
  const resolve = <N extends Needs>(needs: N): Got<N> =>
    Object.fromEntries(Object.entries(needs).map(([key, need]) => [key, given.get(need)])) as Got<N>;
  return {
    give,
    add: <N extends Needs, M, G>(system: System<N, M, G>): Made<M, G> => {
      for (const need of Object.values(system.needs)) wanted.push([need, system.name]);
      const made = start(system.name, system.after, () => system.make(resolve(system.needs))),
        offered = system.offer(made);
      give(system.gives, offered);
      return {
        get now() {
          return made.now;
        },
        port: offered,
        steps: system.steps(offered),
      };
    },
    sealed: (): void => {
      for (const [need, by] of wanted)
        if (!given.has(need)) throw new Error(`${by} needs ${need.port}, which nobody gives`);
    },
  };
};
