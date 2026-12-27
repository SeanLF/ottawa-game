const FAR = 55,
  EVERY = 3;
/** Whether somebody decides anew in this frame where he goes. Near him everybody does in every frame, far away in every third one, companions in the same; whoever is `busy` always does. */
export const thinks = (far: number, frame: number, own: number, busy: boolean): boolean =>
  busy || far < FAR || (frame + Math.floor(own)) % EVERY === 0;
