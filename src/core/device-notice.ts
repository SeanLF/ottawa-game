const AGAIN = 60_000;
export interface Told {
  last: string;
  when: Readonly<Record<string, number>>;
}
export const tell = (told: Told, device: string, now: number, typing: boolean): [Told, boolean] => {
  if (device === told.last) return [told, false];
  const speak = !typing && now - (told.when[device] ?? -Infinity) >= AGAIN;
  return [{ last: device, when: speak ? { ...told.when, [device]: now } : told.when }, speak];
};
