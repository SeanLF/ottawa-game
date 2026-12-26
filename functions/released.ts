import { type Asked, toRoom } from "./room.ts";

/** After a release: the room looks at the page itself, so whoever asks cannot make anything up. */
export const onRequestPost = (asked: Asked): Promise<Response> => toRoom(asked);
