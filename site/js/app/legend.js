import { html, render } from 'lit-html';
import { LINE_COLOURS } from '../render/overlay.js';

const row = (colour, name, text) => html`<li><b style=${`background:${colour}`}>${name}</b>${text}</li>`;

export const drawLegend = (el, G) =>
  render(
    [
      ...G.metro.map((m) =>
        m.id === 'O'
          ? row(LINE_COLOURS.O, 'Ring', 'Around the city')
          : row(LINE_COLOURS[m.id], m.id.slice(1), `${m.s[0]} to ${m.s.at(-1)}`),
      ),
      row('#10222e', 'Rail', 'To other cities, from Union'),
      row('#00856f', 'Tram', `${G.stats.lines} lines on ${G.stats.track} km of street`),
    ],
    el,
  );
