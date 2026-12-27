/** Somebody who is there and looks most like who is not: of the same sort if there is one, else anybody, else -1. */
export const standIn = (list: readonly { id: string }[], who: number, there: (k: number) => boolean): number => {
  const sort = list[who].id.replace(/_\d+$/, "");
  let any = -1;
  for (let k = 0; k < list.length; k += 1) {
    if (!there(k)) continue;
    if (list[k].id.replace(/_\d+$/, "") === sort) return k;
    if (any < 0) any = k;
  }
  return any;
};
