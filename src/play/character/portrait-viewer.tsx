import { cn } from "cn";
import { useEffect, useRef } from "react";
import { input } from "../../base/core/controls.ts";
import { Sf } from "../../interface/hud/glyphs.tsx";
import { Button } from "../../interface/hud/ui/button.tsx";
import { useFrame } from "../../interface/hud/view.ts";
import names from "./names.json" with { type: "json" };
import { type Portrait as Live, portrait, type Sight } from "./portrait.ts";

const DRAG = 0.011,
  STICK = 3.2,
  PRESS = Math.PI / 4;
export const Portrait = ({ sight, className }: { sight: Sight; className?: string }) => {
  const box = useRef<HTMLCanvasElement>(null),
    live = useRef<Live | null>(null),
    held = useRef<number | null>(null);
  useEffect(() => {
    let gone = false;
    if (box.current)
      portrait(box.current).then(
        (one) => {
          if (gone) one.drop();
          else live.current = one;
        },
        (e: unknown) => {
          console.warn("he is not shown", String(e));
        },
      );
    return () => {
      gone = true;
      live.current?.drop();
      live.current = null;
    };
  }, []);
  useFrame((dt) => {
    const push = input.stick("leaf")[0];
    if (push) live.current?.turn(push * STICK * dt);
    live.current?.step(dt, sight);
  });
  const turns = (says: string, by: number) => (
    <Button
      size="round"
      aria-label={says}
      onClick={() => live.current?.turn(by)}
      className="in-data-[by=keys]:focus:ringing"
    >
      <Sf name="chevron.right" className={cn("size-4.5", by < 0 && "rotate-180")} />
    </Button>
  );
  return (
    <div className={cn("relative min-h-0 overflow-hidden rounded-3xl bg-muted", className)}>
      <canvas
        ref={box}
        aria-hidden
        className="absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          held.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (held.current === null) return;
          live.current?.turn((e.clientX - held.current) * DRAG);
          held.current = e.clientX;
        }}
        onPointerUp={() => {
          held.current = null;
        }}
        onPointerCancel={() => {
          held.current = null;
        }}
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-between *:pointer-events-auto">
        {turns(names.says.page.left, -PRESS)}
        {turns(names.says.page.right, PRESS)}
      </div>
    </div>
  );
};
