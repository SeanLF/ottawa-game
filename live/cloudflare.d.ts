declare module "cloudflare:workers" {
  interface Held {
    get: <T>(key: string) => T | undefined;
    put: (key: string, value: unknown) => void;
  }
  interface Ctx {
    storage: { kv: Held; getAlarm: () => Promise<number | null>; setAlarm: (at: number) => Promise<void> };
    acceptWebSocket: (s: WebSocket, tags?: string[]) => void;
    getWebSockets: (tag?: string) => WebSocket[];
    setWebSocketAutoResponse: (pair: unknown) => void;
  }
  export class DurableObject {
    constructor(ctx: Ctx, env: unknown);
    ctx: Ctx;
    env: unknown;
  }
}
declare const WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };
declare const WebSocketRequestResponsePair: new (asks: string, answers: string) => unknown;
