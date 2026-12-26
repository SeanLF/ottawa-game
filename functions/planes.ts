import { type Asked, toRoom } from "./room.ts";

export const onRequestGet = (asked: Asked): Promise<Response> => toRoom(asked);
