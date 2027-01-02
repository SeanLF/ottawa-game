interface Keyed {
  key: string;
}
export interface Hand<A> {
  give: (what: A) => void;
  end: () => void;
}
interface Rules<A, P> {
  hire: (says: (p: P) => void, breaks: (why: string) => void) => Hand<A>;
  silent: number;
  tries: number;
  rest?: number;
  tell: (key: string, why: string) => void;
  later?: (f: () => void, ms: number) => () => void;
}
const wait = (f: () => void, ms: number) => {
  const id = setTimeout(f, ms);
  return () => clearTimeout(id);
};
export const inLine = <A extends Keyed, P extends Keyed>({
  hire,
  silent,
  tries,
  tell,
  rest,
  later = wait,
}: Rules<A, P>) => {
  const waiting = new Map<string, { what: A; done: (p: P | null) => void; ends: number }>();
  let hand: Hand<A> | null = null,
    stop = () => {};
  const watch = () => {
    stop();
    if (waiting.size) stop = later(() => lose(`no answer in ${silent} ms`), silent);
    else if (rest !== undefined)
      stop = later(() => {
        hand?.end();
        hand = null;
      }, rest);
  };
  const lose = (why: string) => {
    const [[key, first] = []] = waiting;
    hand?.end();
    hand = null;
    if (key === undefined || !first) return;
    first.ends += 1;
    waiting.delete(key);
    tell(key, `${why}, ${first.ends < tries ? "asked again" : "given up"}`);
    if (first.ends < tries) waiting.set(key, first);
    else first.done(null);
    for (const { what } of waiting.values()) taken().give(what);
    watch();
  };
  const taken = (): Hand<A> => {
    if (hand) return hand;
    const mine: Hand<A> = hire(
      (p) => {
        if (hand !== mine) return;
        waiting.get(p.key)?.done(p);
        waiting.delete(p.key);
        watch();
      },
      (why) => {
        if (hand === mine) lose(why);
      },
    );
    return (hand = mine);
  };
  return (what: A) =>
    new Promise<P | null>((done) => {
      waiting.get(what.key)?.done(null);
      waiting.delete(what.key);
      waiting.set(what.key, { what, done, ends: 0 });
      taken().give(what);
      if (waiting.size === 1) watch();
    });
};
