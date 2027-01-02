import { input } from "../../base/core/controls.ts";
import { rows, type Vehicle } from "../player/move.ts";
import { type hum, voiceOf } from "../rides/engine-sound.ts";
import { skid } from "../rides/skid-marks.ts";
import { makeOf } from "./car-makes.ts";
import type { Turn } from "./police-frame.ts";
import { build } from "./ride-build.ts";
import type { Site } from "./theft-types.ts";
import type { vehicleImpacts } from "./vehicle-impacts.ts";

interface Needs {
  site: Site;
  engine: ReturnType<typeof hum>;
  bodyOf: ReturnType<typeof vehicleImpacts>["bodyOf"];
}

type Kind = ReturnType<typeof build> | "bike" | null;

const kindOf = ({ pose }: Turn): Kind => {
  const row = pose.ride ? rows[pose.ride as Vehicle] : null;
  return row?.motor ? "bike" : row?.engine ? build(pose.ride as Vehicle) : null;
};
const hums = ({ engine }: Needs, { dt, pose, own }: Turn, kind: Kind): void => {
  engine.step(
    dt,
    kind && kind !== "light" ? voiceOf(kind, kind === "motor" && own ? makeOf(own.model, own.paint) : undefined) : null,
    pose.speed,
    Math.max(input.hold("rise"), input.stick("walk")[1]),
    kind ? pose.drift : 0,
    { ahead: pose.ahead, hand: kind !== null && input.hold("jump") > 0.5, scrape: pose.grinds },
  );
};

export const rideSounds = (needs: Needs) => {
  const { site, bodyOf } = needs;
  let tyres: ReturnType<typeof skid> | null = null;
  return (turn: Turn): void => {
    const { pose } = turn,
      kind = kindOf(turn);
    hums(needs, turn, kind);
    if (kind && site.view) tyres ??= skid(site.view.scene);
    if (tyres) {
      const body = kind ? bodyOf(pose.ride as Vehicle) : null;
      tyres(body && pose, body?.rear ?? 0, body?.wide ?? 0);
    }
  };
};
