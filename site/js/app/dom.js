export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
export const press = (k, v) => {
  for (const b of $$(`[data-${k}]`)) b.setAttribute('aria-pressed', b.dataset[k] === v);
};
