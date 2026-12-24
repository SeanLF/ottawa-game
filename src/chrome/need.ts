export const need = <T extends Element>(q: string) => {
  const e = document.querySelector<T>(q);
  if (!e) throw new Error(`no ${q}`);
  return e;
};
