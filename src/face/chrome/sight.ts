let mark: HTMLElement | SVGElement | null = null,
  was = "";
const LEAST = 4,
  MOST = 90;
export const marks = (at: HTMLElement | SVGElement | null): void => {
  mark = at;
  was = "";
};
export const strays = (radians: number, fov: number, high: number): number =>
  Math.max(LEAST, Math.min(MOST, (Math.tan(radians) / Math.tan((fov * Math.PI) / 360)) * (high / 2)));
export const sighted = (gape: number, cone: boolean, over: boolean): void => {
  const now = `${gape.toFixed(1)} ${cone} ${over}`;
  if (!mark || now === was) return;
  was = now;
  mark.style.setProperty("--gape", `${gape.toFixed(1)}px`);
  mark.dataset.cone = String(cone);
  mark.dataset.over = String(over);
};
