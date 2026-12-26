import { type Asked, toRoom } from "./room.ts";

export const onRequestGet = async (asked: Asked): Promise<Response> => {
  const { headers, url } = asked.request;
  if (headers.get("upgrade") !== "websocket") return new Response("", { status: 426 });
  if (headers.get("origin") !== new URL(url).origin) return new Response("", { status: 403 });
  return toRoom(asked);
};
