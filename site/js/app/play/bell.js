const quiet = navigator.webdriver;
let audio = null;

export function ring(pitch = 1900, loud = 0.12) {
  if (quiet) return;
  audio ??= new AudioContext();
  for (const [n, at] of [0, 0.16].entries())
    for (const part of [1, 2.76]) {
      const start = audio.currentTime + at;
      const tone = new OscillatorNode(audio, { frequency: pitch * part * (n ? 0.98 : 1) });
      const level = new GainNode(audio, { gain: 0 });
      level.gain.setValueAtTime(loud / part, start);
      level.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
      tone.connect(level).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.75);
    }
}
