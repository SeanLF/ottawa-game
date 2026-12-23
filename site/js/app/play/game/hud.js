import { html, nothing, render } from 'lit-html';

const TOAST = 6500;
const MOST = 4;
const MOODS = [
  [40, 'They know your coffee.'],
  [15, 'They nod first.'],
  [-14, 'They have not decided.'],
  [-39, 'They count their change.'],
  [-100, 'They whistle.'],
];
const moodOf = (v) => MOODS.find(([from]) => v >= from)?.[1] ?? MOODS.at(-1)[1];
const LEAVES = [1, 2, 3, 4, 5];
const MOOD = { calm: 'Nobody is looking for you', chase: 'Wardens see you', search: 'Wardens search for you' };

export function makeHud({ host, onPick, onDrop, onRestart, onOpen }) {
  let toasts = [];
  let next = 0;
  let last = '';
  let view = null;
  let sure = false;

  const heat = ({ level, mood, left, seen }) => html`<span
    class=${`gm-heat ${mood}`}
    role="img"
    aria-label=${`${MOOD[mood]}, ${level} of 5`}
    >${LEAVES.map((n) => html`<i class=${n <= level ? 'on' : ''}></i>`)}<b style=${`width:${left * 100}%`}></b></span
  >${seen && !level ? html`<span class="gm-seen">${seen} looking</span>` : nothing}`;

  const card = (c) => html`<section class=${`gm-card ${c.kind}`} aria-live="polite">
    ${c.who ? html`<p class="gm-who"><b>${c.who.name}</b> <span>${c.who.title}</span></p>` : nothing}
    ${c.say ? html`<p class="gm-say">${c.say}</p>` : nothing}
    ${c.sums?.length ? html`<p class="gm-sums">${c.sums.map((s) => html`<span class=${/^−|late/.test(s) || / −/.test(s) ? 'bad' : 'good'}>${s}</span>`)}</p>` : nothing}
    ${c.choices.map(
      (choice, i) => html`<button
        type="button"
        ?disabled=${!choice.on}
        aria-pressed=${choice.chosen ? 'true' : nothing}
        @click=${() => onPick(i)}
      ><kbd>${i + 1}</kbd><span>${choice.text}</span>${choice.note ? html`<small>${choice.note}</small>` : nothing}</button>`,
    )}
    ${c.kind === 'job' ? html`<button type="button" class="gm-drop" @click=${onDrop}><kbd>X</kbd><span>Give up</span></button>` : nothing}
  </section>`;

  const draw = () => {
    if (!view) return;
    const { money, legs, mood, grip = 0 } = view;
    render(
      html`<div class=${`gm-edge ${mood}`} style=${`--grip:${grip}`} aria-hidden="true"></div>
        <button type="button" class="gm-line" @click=${onOpen} aria-label="Open your notebook" aria-keyshortcuts="J">
          <b>${money} $</b>
          <span class="gm-legs" aria-label=${`Legs ${legs * 10} percent`}><i style=${`width:${legs * 10}%`} class=${legs < 3 ? 'low' : ''}></i></span>
          ${heat(view)}
        </button>
        <ul class="gm-toasts" role="status">
          ${toasts.map((t) => html`<li class=${t.kind}>${t.text}</li>`)}
        </ul>
        ${view.card ? card(view.card) : nothing}
        <dialog class="gm-book" aria-label="Your notebook" @close=${() => onOpen(false)}>${view.book ? notebook(view.book) : nothing}</dialog>`,
      host,
    );
  };

  const notebook = ({ jobs, people, towns, things, diary, aim }) => html`
    <header><h2>Notebook</h2><button type="button" @click=${() => host.querySelector('dialog').close()}>Close</button></header>
    <p class="gm-aim">${aim}</p>
    <h3>Work</h3>
    ${jobs.map((j) => html`<p><b>${j.name}</b> ${j.text}</p>`)}
    <h3>Towns</h3>
    ${towns.length ? nothing : html`<p>Nobody has an opinion of you yet.</p>`}
    ${towns.map(
      (t) =>
        html`<p class="gm-town"><b>${t.name}</b><meter min="-100" max="100" low="-15" high="15" optimum="100" .value=${t.standing}></meter><span>${t.standing > 0 ? '+' : ''}${t.standing}. ${moodOf(t.standing)}</span></p>`,
    )}
    <h3>People</h3>
    ${people.length ? nothing : html`<p>You have met nobody.</p>`}
    ${people.map((p) => html`<p><b>${p.name}</b>, ${p.title}. ${p.mood}</p>`)}
    <h3>Yours</h3>
    <p>${things.length ? things.join(', ') : 'Twelve dollars and good shoes, at the start.'}</p>
    ${diary.length ? html`<h3>So far</h3><ol>${diary.map((d) => html`<li>${d}</li>`)}</ol>` : nothing}
    <button type="button" class="gm-again" @click=${() => {
      if (sure) onRestart();
      sure = !sure;
      draw();
    }}>${sure ? 'Really? Everything goes' : 'Start over'}</button>`;

  return {
    show(next) {
      const key = JSON.stringify(next);
      if (key === last) return;
      last = key;
      view = next;
      draw();
    },
    toast(text, kind = '') {
      const t = { id: next++, text, kind };
      toasts = [t, ...toasts].slice(0, MOST);
      draw();
      setTimeout(() => {
        toasts = toasts.filter((o) => o !== t);
        draw();
      }, TOAST);
    },
    open(on) {
      const dialog = host.querySelector('dialog');
      sure = false;
      if (on && !dialog.open) dialog.showModal();
      if (!on && dialog.open) dialog.close();
    },
    get reading() {
      return Boolean(host.querySelector('dialog')?.open);
    },
  };
}
