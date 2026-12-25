interface Way { left: number; far: number }
/** A whistle with a pea in it, made here: two tones that tremble together. */
export const whistle = () => {
  let ctx: AudioContext | null = null;
  const blow = ({ left, far }: Way, lasts: number, after = 0): void => {
    if (new URLSearchParams(location.search).has("still")) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + after, g = ctx.createGain(), pan = ctx.createStereoPanner(), pea = ctx.createOscillator(), loud = 0.11 / (1 + (far / 30) ** 2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.03);
    g.gain.setValueAtTime(loud, t + lasts - 0.06);
    g.gain.linearRampToValueAtTime(0, t + lasts);
    pan.pan.value = Math.max(-0.9, Math.min(0.9, -left));
    pea.frequency.value = 27;
    for (const [hz, share, deep] of [[2380, 1, 110], [2870, 0.55, 90]]) { const o = ctx.createOscillator(), own = ctx.createGain(), depth = ctx.createGain(); o.frequency.value = hz; own.gain.value = share; depth.gain.value = deep; pea.connect(depth).connect(o.frequency); o.connect(own).connect(g); o.start(t); o.stop(t + lasts); }
    g.connect(pan).connect(ctx.destination);
    pea.start(t);
    pea.stop(t + lasts);
  };
  /** Four short knocks on stone: a horse, nearer or further. */
  const hooves = ({ left, far }: Way, step: number): void => {
    if (new URLSearchParams(location.search).has("still")) return;
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    for (const [k, hz] of [[0, 620], [0.5, 540]]) {
      const t = ctx.currentTime + k * step, o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner(), loud = 0.32 / (1 + (far / 14) ** 2);
      o.type = "triangle";
      o.frequency.setValueAtTime(hz * (0.94 + Math.random() * 0.12), t);
      o.frequency.exponentialRampToValueAtTime(hz * 0.35, t + 0.05);
      g.gain.setValueAtTime(loud, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.075);
      pan.pan.value = Math.max(-0.9, Math.min(0.9, -left));
      o.connect(g).connect(pan).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.09);
    }
  };
  return { hooves, call: (way: Way) => { blow(way, 0.22); blow(way, 0.6, 0.3); }, stop: () => { void ctx?.close(); ctx = null; } };
};
