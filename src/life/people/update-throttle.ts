const FAR = 55,
  EVERY = 3;
export const thinks = (far: number, frame: number, own: number, busy: boolean): boolean =>
  busy || far < FAR || (frame + Math.floor(own)) % EVERY === 0;
