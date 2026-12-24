export interface Frame { lng: number; lat: number; toLngLat: [number, number, number, number]; toLocal: [number, number, number, number] }
const ask = async (left: number): Promise<Frame> => {
  const r = await fetch("/frame").catch(() => null);
  if (r?.ok) return r.json();
  if (!left) throw new Error("no frame");
  await new Promise((done) => { setTimeout(done, 250); });
  return ask(left - 1);
};
export const frame = await ask(60);
export const toLngLat = (x: number, y: number): [number, number] => [frame.lng + frame.toLngLat[0] * x + frame.toLngLat[1] * y, frame.lat + frame.toLngLat[2] * x + frame.toLngLat[3] * y];
export const toLocal = (lng: number, lat: number): [number, number] => {
  const a = lng - frame.lng, b = lat - frame.lat;
  return [frame.toLocal[0] * a + frame.toLocal[1] * b, frame.toLocal[2] * a + frame.toLocal[3] * b];
};
export const northOffset = Math.atan2(frame.toLocal[1], frame.toLocal[3]);
