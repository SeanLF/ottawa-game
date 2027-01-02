const AWAKE = 130,
  DREAM = 210,
  DREAM_WAYS = 1.8;
export const crowdUsual = (dream: number, share: number, total: number, quality: number): number =>
  Math.round(
    Math.min((dream ? DREAM : AWAKE) * Math.min(1, share), total * (dream ? DREAM_WAYS : 1) * share) * quality,
  );
