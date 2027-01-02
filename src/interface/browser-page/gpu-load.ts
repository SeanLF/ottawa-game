import { GPUTimer, type WebGPURenderer } from "three/webgpu";

const EVERY = 250,
  KEEP = 4;

export const share = (ms: number | null, frame: number): number | null => {
  if (ms === null || !Number.isFinite(frame) || frame <= 0) return null;
  return Math.min(100, (ms / frame) * 100);
};

export const gauge = (real: WebGPURenderer, visible: () => boolean) => {
  const timer = new GPUTimer(real),
    samples: number[] = [];
  let at = 0,
    busy = false,
    started = false,
    finished = true;
  const settle = (work: Promise<{ delta: number } | null>, keep: boolean): void => {
    void work
      .then(
        (result) => {
          if (keep && result !== null && Number.isFinite(result.delta)) {
            samples.push(result.delta);
            if (samples.length > KEEP) samples.shift();
          }
        },
        () => {},
      )
      .finally(() => {
        busy = false;
      });
  };
  const stop = (keep: boolean): void => {
    try {
      settle(timer.end(), keep);
    } catch {
      busy = false;
    }
  };
  return {
    begin: () => {
      const was = finished;
      finished = false;
      if (started) {
        started = false;
        stop(false);
      }
      const now = performance.now();
      if (was && !busy && visible() && now - at >= EVERY) {
        try {
          timer.begin();
          started = true;
          busy = true;
          at = now;
        } catch {
          busy = false;
        }
      }
    },
    end: () => {
      finished = true;
      if (started) {
        started = false;
        stop(true);
      }
    },
    read: (): number | null => (samples.length ? samples.reduce((sum, ms) => sum + ms, 0) / samples.length : null),
    clear: () => {
      samples.length = 0;
    },
  };
};
