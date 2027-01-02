import { type Choice, type Frames, history, needsOffer, spikeAt, typical } from "./rules.ts";

const FRAMES = 45;

export const measuring = ({
  choice,
  still,
  beat,
  fair,
  judged,
  offer,
  tell,
}: {
  choice: () => Choice;
  still: boolean;
  beat: { rate: () => number; held: () => boolean };
  fair: (fps: number, rate: number, held: boolean) => number;
  judged: (fps: number, seconds: number) => void;
  offer: () => void;
  tell: (fps: number) => void;
}) => {
  const lately: number[] = [];
  let recent: Frames[] = [],
    offered = false,
    count = 0,
    slow = 0,
    spikes = 0,
    sampled = choice();
  const empty = (): void => {
    count = slow = spikes = 0;
    lately.length = 0;
  };
  const reset = (): void => {
    recent = [];
    empty();
  };
  const weigh = (chosen: Choice, fps: number): void => {
    if (still) return;
    if (chosen === "automatic") judged(fair(typical(lately), beat.rate(), beat.held()), slow / 1000);
    else if (!offered && (chosen === "medium" || chosen === "high")) {
      recent = history(recent, { fps: fair(fps, beat.rate(), beat.held()), seconds: slow / 1000, spikes });
      if (needsOffer(recent)) {
        offered = true;
        offer();
      }
    }
  };
  return {
    reset,
    frame: (raw: number, running: boolean): void => {
      const chosen = choice();
      if (chosen !== sampled || !running) {
        sampled = chosen;
        reset();
      }
      if (!running) return;
      count += 1;
      slow += raw;
      lately.push(raw);
      if (raw > spikeAt(beat.rate())) spikes += 1;
      if (count !== FRAMES) return;
      const fps = (FRAMES * 1000) / slow;
      weigh(chosen, fps);
      tell(fps);
      empty();
    },
  };
};
