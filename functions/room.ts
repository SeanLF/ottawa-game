/** The way to the one room that all pages share, see live/index.ts. */
export interface Asked { request: Request; env: { ROOM: { idFromName: (name: string) => unknown; get: (id: unknown) => { fetch: (r: Request) => Promise<Response> } } } }
/** Only a method, an address and what a line needs go on: no address of the visitor, no browser, no cookie. */
export const toRoom = ({ request, env: { ROOM } }: Asked): Promise<Response> => {
  const headers = new Headers();
  for (const name of ["upgrade", "connection", "sec-websocket-key", "sec-websocket-version"]) { const value = request.headers.get(name); if (value) headers.set(name, value); }
  return ROOM.get(ROOM.idFromName("ottawa")).fetch(new Request(request.url, { headers }));
};
