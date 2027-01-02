import * as R from "@dimforge/rapier3d-compat";
import { stage, warmed } from "./simulation-setup.ts";
import type { Tells, Told } from "./worker-messages.ts";

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Told>) => void) | null;
  postMessage: (m: Tells, move?: Transferable[]) => void;
};
void R.init().then(() => {
  const all = stage(R);
  warmed(R);
  scope.onmessage = ({ data }) => {
    switch (data.do) {
      case "tile":
        all.tile(data.tile);
        return;
      case "hull":
        all.hull(data.hull);
        return;
      case "begin":
        all.begin(data.slot, data.start);
        return;
      case "drop":
        all.drop(data.slot);
        return;
      case "throw":
        all.throw(data.slot, data.thing);
        return;
      case "leave":
        all.leave(data.slot);
        return;
      case "skid":
        all.skid(data.slot, data.car);
        return;
      case "kick":
        all.kick(data.slot, data.by);
        return;
      case "tick": {
        const from = performance.now(),
          { out } = data;
        all.step(data.dt, data.rides, data.posts);
        all.write(out);
        scope.postMessage({ did: "poses", out, ms: performance.now() - from, wants: [...all.floor.wants.values()] }, [
          out.buffer as ArrayBuffer,
        ]);
      }
    }
  };
  scope.postMessage({ did: "ready" });
});
