export interface Frame { lng: number; lat: number; toLngLat: [number, number, number, number]; toLocal: [number, number, number, number] }
export const frame: Frame = await (await fetch("/frame")).json();
export const toLngLat = (x: number, y: number): [number, number] => [frame.lng + frame.toLngLat[0] * x + frame.toLngLat[1] * y, frame.lat + frame.toLngLat[2] * x + frame.toLngLat[3] * y];
export const toLocal = (lng: number, lat: number): [number, number] => {
  const a = lng - frame.lng, b = lat - frame.lat;
  return [frame.toLocal[0] * a + frame.toLocal[1] * b, frame.toLocal[2] * a + frame.toLocal[3] * b];
};
export const northOffset = Math.atan2(frame.toLocal[1], frame.toLocal[3]);
