import { cn } from "cn";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { input } from "../controls";
import { Cue, Sf } from "./glyphs";
import { board, type Key, keyAt, push, rest, type Side, spotOf, step, wide } from "./split.ts";

const sides: Side[] = ["left", "right"], trigger = { left: "Gamepad_LeftTriggerAxis", right: "Gamepad_RightTriggerAxis" } as const, badge = { left: "l2", right: "r2" };
const homes = { left: spotOf("left", "f"), right: spotOf("right", "j") };
const Legend = ({ name }: { name: string }) => {
  if (name === "erase") return <><Sf name="delete.left" className="size-4.5" /><Cue action="erase" className="size-4.5 opacity-60" /></>;
  if (name === "enter") return "Go";
  return name === "space" ? <Cue action="space" className="size-4.5 opacity-60" /> : name;
};
export const Board = ({ press }: { press: (name: string) => void }) => {
  const [at, setAt] = useState(homes), root = useRef<HTMLDivElement>(null), now = useRef(at);
  useEffect(() => { for (const side of sides) input.on(`${side}type`, () => press(keyAt(side, now.current[side]).name)); });
  useEffect(() => {
    let frame = 0, before = performance.now(), held = { left: rest, right: rest };
    const watch = (time: number) => {
      const dt = Math.min(0.05, (time - before) / 1000);
      before = time;
      for (const side of sides) {
        const [next, way] = push(held[side], input.stick(`${side}hand`), dt);
        held = { ...held, [side]: next };
        if (way) { now.current = { ...now.current, [side]: step(side, now.current[side], way) }; setAt(now.current); }
        root.current?.querySelector(`[data-hand=${side}]`)?.toggleAttribute("data-lit", input.down.has(trigger[side]));
      }
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(frame);
  }, []);
  const cap = (k: Key, side: Side, row: number, n: number) => {
    const here = at[side].row === row && at[side].at === n;
    return (
      <span key={`${side} ${row} ${n}`} data-hand={here ? side : undefined} style={{ "--x": k.x, "--w": k.wide, "--row": row } as CSSProperties} className={cn("absolute top-[calc(var(--row)*40px)] left-[calc(var(--x)*var(--unit))] flex h-9 w-[calc(var(--w)*var(--unit)-4px)] items-center justify-center gap-1 rounded-lg bg-white text-[15px] shadow-[0_0_0_.5px_#0000002e,0_1px_1px_#0000001f]", side === "right" && "ml-(--split)", here && "bg-ring font-semibold text-white shadow-none data-lit:scale-94 data-lit:brightness-85")}>
        <Legend name={k.name} />
        {here && <span className="absolute -top-3 -right-2 z-10 grid *:col-start-1 *:row-start-1"><Sf name={`${badge[side]}.button.roundedtop.horizontal.fill`} className="size-6 text-white" /><Sf name={`${badge[side]}.button.roundedtop.horizontal`} className="size-6 text-ring" /></span>}
      </span>
    );
  };
  return (
    <div ref={root} aria-hidden style={{ "--wide": wide } as CSSProperties} className="relative mx-auto mt-3 h-49 w-[calc(var(--wide)*var(--unit)+var(--split)-4px)] shrink-0 [--split:20px] [--unit:min(42px,calc((100vw-76px)/var(--wide)))]">
      {board.map((r, row) => sides.map((side) => r[side].map((k, n) => cap(k, side, row, n))))}
    </div>
  );
};
