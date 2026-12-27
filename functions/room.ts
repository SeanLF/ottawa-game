import { netOf } from "./tell.ts";

export interface Asked {
  request: Request;
  env: {
    ROOM: { idFromName: (name: string) => unknown; get: (id: unknown) => { fetch: (r: Request) => Promise<Response> } };
  };
}
export const toRoom = ({ request, env: { ROOM } }: Asked): Promise<Response> => {
  const headers = new Headers();
  for (const name of ["upgrade", "connection", "sec-websocket-key", "sec-websocket-version"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("net", netOf(request.headers.get("cf-connecting-ip") ?? ""));
  return ROOM.get(ROOM.idFromName("ottawa")).fetch(new Request(request.url, { headers }));
};
