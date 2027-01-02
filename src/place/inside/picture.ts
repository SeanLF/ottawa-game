import type { CityView, Picture, RoomView } from "../../base/contracts/picture";

export const pictureOf = <Scene, Camera>(
  city: CityView<Scene, Camera>,
  room: RoomView<Scene, Camera> | null,
  outsideVisible: boolean,
): Picture<Scene, Camera> => (room === null ? [city] : outsideVisible ? [city, room] : [room]);
