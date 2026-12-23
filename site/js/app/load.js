import { $ } from './dom.js';

export const say = (text, percent) => {
  $('#load p').textContent = text;
  $('#load i').style.width = `${percent}%`;
  return new Promise((done) => setTimeout(done, 20));
};

export async function getJson(url, size, tick) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${url} ${r.status}`);
  const reader = r.body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    n += value.length;
    tick(Math.min(1, n / size));
  }
  return JSON.parse(await new Blob(parts).text());
}
