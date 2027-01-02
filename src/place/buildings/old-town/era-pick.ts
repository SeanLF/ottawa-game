export const standingIn = <B>(old: boolean, aged: ReadonlyMap<string, B> | undefined, today: ReadonlyMap<string, B>) =>
  old && aged?.size ? aged : today;
