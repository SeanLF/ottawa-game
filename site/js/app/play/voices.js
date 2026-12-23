const hisses = new WeakMap();
const { random } = Math;

function hiss(audio) {
  let buffer = hisses.get(audio);
  if (!buffer) {
    buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    hisses.set(audio, buffer);
  }
  return new AudioBufferSourceNode(audio, { buffer, loop: true, playbackRate: 0.9 + random() * 0.2 });
}

function follow(param, at, points) {
  const [[first, value], ...rest] = points;
  param.setValueAtTime(value, at + first);
  for (const [t, v] of rest) param.linearRampToValueAtTime(v, at + t);
}

function level(audio, out, at, points) {
  const gain = new GainNode(audio, { gain: 0 });
  gain.gain.setValueAtTime(0, at);
  follow(gain.gain, at, points[0][0] ? [[0, 0], ...points] : points);
  gain.connect(out);
  return gain;
}

function run(source, at, points) {
  source.start(at, source.buffer ? random() : undefined);
  source.stop(at + points.at(-1)[0] + 0.02);
}

function tone(audio, out, at, { type = 'sine', hz, loud }) {
  const source = new OscillatorNode(audio, { type });
  follow(source.frequency, at, Array.isArray(hz) ? hz : [[0, hz]]);
  source.connect(level(audio, out, at, loud));
  run(source, at, loud);
  return source;
}

function puff(audio, out, at, { type = 'bandpass', hz, q = 1, loud }) {
  const source = hiss(audio);
  const filter = new BiquadFilterNode(audio, { type, Q: q });
  follow(filter.frequency, at, Array.isArray(hz) ? hz : [[0, hz]]);
  source.connect(filter).connect(level(audio, out, at, loud));
  run(source, at, loud);
}

const strike = (loud, ends, at = 0) => [
  [at, 0],
  [at + 0.003, loud],
  [at + ends * 0.35, loud * 0.28],
  [at + ends, 0],
];
const chime = (audio, out, at, hz, parts, loud, ends) => {
  for (const [ratio, share, short = 1] of parts)
    tone(audio, out, at, { hz: hz * ratio, loud: strike(loud * share, ends * short) });
};

const STEPS = {
  stone: { hz: 1500, q: 0.8, loud: 0.16, ends: 0.055, low: 130 },
  grass: { hz: 700, q: 0.6, loud: 0.12, ends: 0.1, low: 80 },
  snow: { hz: 2600, q: 1.6, loud: 0.13, ends: 0.17, low: 95 },
  wood: { hz: 480, q: 1.4, loud: 0.2, ends: 0.08, low: 170 },
};
const WORDS = {
  hey: { first: [560, 380], second: [1750, 2150], lasts: 0.34 },
  oh: { first: [540, 400], second: [980, 760], lasts: 0.3 },
  eh: { first: [620, 560], second: [1700, 1850], lasts: 0.22 },
};

export const VOICES = {
  bell(audio, out, at, { pitch = 1 }) {
    for (const [again, off] of [0, 0.16].entries())
      chime(
        audio,
        out,
        at + off,
        1900 * pitch * (again ? 0.98 : 1),
        [
          [1, 1],
          [2.76, 0.36, 0.7],
          [5.4, 0.12, 0.3],
        ],
        0.16,
        0.8,
      );
    return 1;
  },
  gong(audio, out, at, { pitch = 1 }) {
    for (const [again, hz] of [622, 494].entries())
      chime(
        audio,
        out,
        at + again * 0.42,
        hz * pitch,
        [
          [1, 1],
          [2.01, 0.42, 0.7],
          [3.03, 0.2, 0.4],
          [5.1, 0.1, 0.2],
        ],
        0.22,
        1.5,
      );
    return 2;
  },
  whistle(audio, out, at, { pitch = 1 }) {
    for (const [off, long] of [
      [0, 0.12],
      [0.19, 0.46],
    ]) {
      const from = at + off;
      const loud = [
        [0, 0],
        [0.02, 0.15],
        [long, 0.13],
        [long + 0.05, 0],
      ];
      const pea = new GainNode(audio, { gain: 0.62 });
      const rattle = new OscillatorNode(audio, { frequency: 41 });
      rattle.connect(new GainNode(audio, { gain: 0.38 })).connect(pea.gain);
      pea.connect(out);
      run(rattle, from, loud);
      for (const [hz, share] of [
        [2890, 1],
        [3060, 0.55],
      ])
        tone(audio, pea, from, { hz: hz * pitch, loud: loud.map(([t, v]) => [t, v * share]) });
      puff(audio, pea, from, { hz: 3000 * pitch, q: 5, loud: loud.map(([t, v]) => [t, v * 1.4]) });
    }
    return 0.8;
  },
  shout(audio, out, at, { pitch = 0.85 + random() * 0.9, word = 'hey' }) {
    const { first, second, lasts } = WORDS[word];
    const voice = new GainNode(audio, { gain: 1 });
    const mouth = [
      [first, 5, 1],
      [second, 9, 0.55],
      [[2700, 2800], 10, 0.22],
    ];
    for (const [[from, to], q, share] of mouth) {
      const filter = new BiquadFilterNode(audio, { type: 'bandpass', Q: q });
      follow(filter.frequency, at, [
        [0, from * (0.85 + pitch * 0.12)],
        [lasts, to * (0.85 + pitch * 0.12)],
      ]);
      voice
        .connect(filter)
        .connect(new GainNode(audio, { gain: share }))
        .connect(out);
    }
    const f0 = 165 * pitch;
    tone(audio, voice, at, {
      type: 'sawtooth',
      hz: [
        [0, f0],
        [0.09, f0 * 1.35],
        [lasts, f0 * 0.82],
      ],
      loud: [
        [0.03, 0],
        [0.09, 0.5],
        [lasts * 0.7, 0.36],
        [lasts, 0],
      ],
    });
    puff(audio, voice, at, {
      type: 'highpass',
      hz: 900,
      loud: [
        [0, 0],
        [0.03, 0.3],
        [0.09, 0.05],
        [lasts, 0],
      ],
    });
    return lasts + 0.1;
  },
  coin(audio, out, at, { pitch = 1 }) {
    for (const [off, hz] of [
      [0, 3950],
      [0.075, 5270],
    ])
      chime(
        audio,
        out,
        at + off,
        hz * pitch,
        [
          [1, 1],
          [1.51, 0.5, 0.6],
          [2.3, 0.25, 0.3],
        ],
        0.09,
        0.34,
      );
    return 0.5;
  },
  step(audio, out, at, { on = 'stone' }) {
    const { hz, q, loud, ends, low } = STEPS[on];
    const heavy = 0.8 + random() * 0.4;
    puff(audio, out, at, { hz: hz * heavy, q, loud: strike(loud * heavy, ends) });
    tone(audio, out, at, {
      hz: [
        [0, low],
        [0.06, low * 0.6],
      ],
      loud: strike(0.14 * heavy, 0.07),
    });
    if (on === 'snow') puff(audio, out, at + 0.05, { hz: 3300 * heavy, q: 3, loud: strike(loud * 0.7, 0.11) });
    return 0.25;
  },
  thud(audio, out, at) {
    tone(audio, out, at, {
      hz: [
        [0, 120],
        [0.16, 46],
      ],
      loud: strike(0.55, 0.2),
    });
    puff(audio, out, at, { type: 'lowpass', hz: 700, loud: strike(0.22, 0.12) });
    return 0.3;
  },
  clatter(audio, out, at) {
    let when = 0;
    for (let k = 0; k < 7; k++) {
      const loud = 0.16 * 0.8 ** k;
      chime(
        audio,
        out,
        at + when,
        620 + random() * 900,
        [
          [1, 1],
          [2.7, 0.6, 0.5],
          [4.3, 0.4, 0.3],
        ],
        loud,
        0.22,
      );
      puff(audio, out, at + when, { hz: 2400, q: 0.7, loud: strike(loud * 1.3, 0.07) });
      when += 0.05 + random() * 0.09;
    }
    return when + 0.3;
  },
  skid(audio, out, at) {
    const loud = [
      [0, 0],
      [0.04, 0.16],
      [0.16, 0.12],
      [0.26, 0],
    ];
    puff(audio, out, at, { hz: 1500 + random() * 300, q: 2.4, loud });
    puff(audio, out, at, { hz: 420, q: 0.8, loud });
    return 0.3;
  },
};
