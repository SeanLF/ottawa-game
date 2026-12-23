import { html, render } from 'lit-html';
import * as THREE from 'three/webgpu';
import { keep, kept } from './memory.js';

const TWICE = 2;
const TIMES = { midday: 'Day', golden: 'Evening', twilight: 'Dusk', midnight: 'Night' };
const SEASONS = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
const LESSONS = {
  foot: [
    ['walk', 'W A S D', 'Walk', 2.5],
    ['look', 'Mouse', 'Look around', 1.2],
    ['run', 'Shift', 'Run', 1.5],
    ['jump', 'Space', 'Jump', 0.8],
  ],
  bike: [
    ['pedal', 'W A S D', 'Ride', 3],
    ['push', 'Shift', 'Push hard', 2],
    ['brake', 'S', 'Brake, and slide in a turn', 0.8],
    ['jump', 'Space', 'Hop', 1.4],
    ['lift', 'C', 'Hold for a wheelie', 1.5],
  ],
  tram: [['look', 'Mouse', 'Look around', 1.2]],
};
const nameOf = (key) => (key === ' ' ? 'Space' : key.toUpperCase());
const label = (what) => what[0].toUpperCase() + what.slice(1);

export function makeHud({ host, cam, act, openMap, leave, sound }) {
  const used = kept('hints', {});
  const learnt = kept('lessons', {});
  const spots = new Map();
  const p = new THREE.Vector3();
  let offers = [];
  let lesson = '';
  let said = '';
  let rounds = '';

  const row = (title, key, names) => html`<fieldset>
    <legend>${title}</legend>
    ${Object.entries(names).map(
      ([id, name]) =>
        html`<button type="button" data-t=${key === 't' ? id : null} data-s=${key === 's' ? id : null}>${name}</button>`,
    )}
  </fieldset>`;
  render(
    html`<button type="button" class="pl-open" aria-haspopup="dialog" aria-keyshortcuts="Escape M" @click=${() => open()}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h16M2 10h16M2 15h16" /></svg>Menu
      </button>
      <p class="pl-news" role="status"></p>
      <p class="pl-lesson" aria-hidden="true"></p>
      <div class="pl-spots" aria-hidden="true"></div>
      <div class="pl-stick" aria-hidden="true"><i></i></div>
      <div class="pl-rounds"></div>
      <dialog class="pl-menu" aria-label="Menu" @keydown=${inMenu} @click=${outside}>
        <div>
          ${row('Time', 't', TIMES)} ${row('Season', 's', SEASONS)}
          <div class="pl-acts">
            <button type="button" @click=${() => shut(openMap)}>City map</button>
            <button type="button" class="pl-sound" @click=${flipSound}></button>
            <button type="button" @click=${() => shut(leave)}>Leave</button>
            <button type="button" class="pl-back" autofocus @click=${() => shut()}>Back to the street</button>
          </div>
        </div>
      </dialog>`,
    host,
  );
  const $ = (name) => host.querySelector(`.pl-${name}`);
  const [menu, news, teach, layer, stick, round] = ['menu', 'news', 'lesson', 'spots', 'stick', 'rounds'].map($);
  const write = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };
  showSound();

  function showSound() {
    const on = sound?.on ?? false;
    $('sound').hidden = !sound;
    $('sound').setAttribute('aria-pressed', on);
    write($('sound'), on ? 'Sound on' : 'Sound off');
  }
  function flipSound() {
    sound.flip();
    showSound();
  }
  function open() {
    if (menu.open || document.querySelector('dialog[open]')) return;
    menu.showModal();
  }
  function shut(then) {
    menu.close();
    then?.();
  }
  function outside(e) {
    if (e.target === menu) menu.close();
  }
  function inMenu(e) {
    if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey) return;
    e.stopPropagation();
    menu.close();
  }

  const known = (what) => (used[what] ?? 0) >= TWICE;
  function spot(key) {
    let el = spots.get(key);
    if (!el) {
      el = document.createElement('p');
      el.append(document.createElement('kbd'), document.createElement('span'));
      layer.append(el);
      spots.set(key, el);
    }
    return el;
  }
  function project(x, y, z) {
    p.set(x, y, z).project(cam);
    return p.z < 1 ? [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight] : null;
  }
  function place(el, at, body) {
    const seen = project(...at);
    if (!seen) return false;
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const top = project(body.x, body.y + 1.9, body.z);
    const foot = project(body.x, body.y, body.z);
    let [x, y] = seen;
    y = Math.max(74 + h, Math.min(innerHeight - 90, y));
    if (top && foot) {
      const half = (foot[1] - top[1]) * 0.2 + w / 2 + 10;
      if (Math.abs(x - foot[0]) < half && y > top[1] - 6 && y - h < foot[1]) x = foot[0] + (x < foot[0] ? -half : half);
    }
    x = Math.max(w / 2 + 12, Math.min(innerWidth - w / 2 - 12, x));
    el.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`;
    return true;
  }

  return {
    get busy() {
      return menu.open;
    },
    open,
    close: () => menu.close(),
    did(kind) {
      if (!kind) return;
      used[kind] = (used[kind] ?? 0) + 1;
      keep('hints', used);
    },
    practise(what, dt) {
      if ((learnt[what] ?? 0) > 60) return;
      const before = learnt[what] ?? 0;
      learnt[what] = before + dt;
      if (Math.floor(before) !== Math.floor(learnt[what])) keep('lessons', learnt);
    },
    show({ can, line, how, touch }) {
      offers = can;
      write(news, line);
      const next = touch ? null : LESSONS[how].find(([id, , , enough]) => (learnt[id] ?? 0) < enough);
      const now = next ? next[0] : '';
      if (now !== lesson) {
        lesson = now;
        teach.classList.toggle('on', Boolean(next));
        if (next) render(html`<kbd>${next[1]}</kbd> ${next[2]}`, teach);
      }
      const list = touch ? can.slice(0, 3) : [];
      const names = list.map(([key, what, , more]) => [key, more?.short ?? label(what), what]);
      const text = JSON.stringify(names);
      if (text !== rounds) {
        rounds = text;
        render(
          names.map(
            ([key, short, what]) =>
              html`<button type="button" aria-label=${label(what)} @click=${() => act(key)}>${short}</button>`,
          ),
          round,
        );
      }
    },
    say(text) {
      said = text;
      return said;
    },
    frame({ body, input }) {
      host.classList.toggle('touch', input.touch);
      const live = new Set();
      for (const [key, what, , more] of input.touch ? [] : offers) {
        if (!more?.at || known(more.kind)) continue;
        const el = spot(key);
        write(el.firstChild, nameOf(key));
        write(el.lastChild, label(what));
        if (place(el, more.at, body)) live.add(key);
      }
      for (const [key, el] of spots) el.classList.toggle('on', live.has(key));
      const { base, stick: at } = input;
      stick.classList.toggle('on', Boolean(base));
      if (!base) return;
      stick.style.transform = `translate(${base.x}px,${base.y}px)`;
      stick.firstElementChild.style.transform = `translate(${at[0] * 46}px,${at[1] * 46}px)`;
    },
  };
}
