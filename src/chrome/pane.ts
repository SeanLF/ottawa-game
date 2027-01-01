export type LngLat = { lng: number; lat: number } | [lng: number, lat: number];
interface Pixel {
  x: number;
  y: number;
}
export interface Pane {
  getZoom(): number;
  getCenter(): { lng: number; lat: number };
  project(at: LngLat): Pixel;
  isMoving(): boolean;
  isZooming(): boolean;
  jumpTo(to: { center?: LngLat; zoom?: number }): unknown;
  easeTo(to: { center?: LngLat; zoom?: number; duration?: number }): unknown;
  panBy(by: [x: number, y: number], how: { animate: false }): unknown;
}
export interface PinLook {
  element: HTMLElement;
  subpixelPositioning?: boolean;
  rotationAlignment?: "map";
}
export interface Pin<P> {
  setLngLat(at: LngLat): unknown;
  setRotation(degrees: number): unknown;
  getRotation(): number;
  setOpacity(much: string): unknown;
  getElement(): HTMLElement;
  addTo(pane: P): unknown;
  remove(): unknown;
}
export type Pins<P> = (look: PinLook) => Pin<P>;
export type Mode = "follow" | "hold" | "arrive";
export interface Seen {
  center: [lng: number, lat: number];
  zoom: number;
  mode: Mode;
  near: boolean;
  before: number;
}
