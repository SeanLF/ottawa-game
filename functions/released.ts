import { type Asked, toRoom } from "./room.ts";

export const onRequestPost = (asked: Asked): Promise<Response> => toRoom(asked);
