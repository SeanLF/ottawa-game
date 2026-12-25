import { cn } from "cn";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { input } from "../controls";
import { glyphs } from "../controls/family.ts";
import { Cue, Sf } from "./glyphs";
import { board, type Key, keyAt, push, rest, type Side, spotOf, step, wide } from "./split.ts";
import { useFrame, useView } from "./view";

const sides: Side[] = ["left", "right"], trigger = { left: "Gamepad_LeftTriggerAxis", right: "Gamepad_RightTriggerAxis" } as const;
const homes = { left: spotOf("left", "f"), right: spotOf("right", "j") };
const Legend = ({ name }: { name: string }) => {
  if (name === "erase") return <><Sf name="delete.left" className="size-4.5" /><Cue action="erase" className="size-4.5 opacity-60" /></>;
  return name === "space" ? <Cue action="space" className="size-4.5 opacity-60" /> : name;
};
export const Board = ({ press }: { press: (name: string) => void }) => {
  const family = useView("family"), badge = (side: Side) => glyphs[family][trigger[side]]?.[0], [at, setAt] = useState(homes), root = useRef<HTMLDivElement>(null), now = useRef(at), held = useRef({ left: rest, right: rest });
  useEffect(() => { for (const side of sides) input.on(`${side}type`, () => press(keyAt(side, now.current[side]).name)); });
  useFrame((dt) => {
    for (const side of sides) {
      const [next, way] = push(held.current[side], input.stick(`${side}hand`), dt);
      held.current[side] = next;
      if (way) { now.current = { ...now.current, [side]: step(side, now.current[side], way) }; setAt(now.current); }
      root.current?.querySelector(`[data-hand=${side}]`)?.toggleAttribute("data-lit", input.down.has(trigger[side]));
    }
  });
  const spot = (k: Key, side: Side, row: number) => ({ style: { "--x": k.x, "--w": k.wide, "--row": row } as CSSProperties, className: cn("absolute top-[calc(var(--row)*2.5rem)] left-[calc(var(--x)*var(--unit))] flex h-9 w-[calc(var(--w)*var(--unit)-0.25rem)] items-center justify-center gap-1 rounded-lg text-[0.9375rem]", side === "right" && "ml-(--split)") });
  const cap = (k: Key, side: Side, row: number, n: number) => { const { style, className } = spot(k, side, row); return <span key={`${side} ${row} ${n}`} style={style} className={cn(className, "bg-raised shadow-[0_0_0_.5px_#0000002e,0_1px_1px_#0000001f]")}><Legend name={k.name} /></span>; };
  const thumb = (side: Side) => {
    const k = keyAt(side, at[side]), { style, className } = spot(k, side, at[side].row);
    return (
      <span key={side} data-hand={side} style={style} className={cn(className, "z-10 scale-108 bg-ring text-base font-semibold text-white shadow-aim transition-[top,left,width,scale,filter] duration-120 ease-sheet data-lit:scale-98 data-lit:brightness-85 motion-reduce:transition-none")}>
        <Legend name={k.name} />
        <span className="absolute -top-3.5 -right-2.5 grid *:col-start-1 *:row-start-1"><Sf name={`${badge(side)}.fill`} className="size-6 text-white" /><Sf name={`${badge(side)}`} className="size-6 text-ring" /></span>
      </span>
    );
  };
  return (
    <div ref={root} aria-hidden style={{ "--wide": wide } as CSSProperties} className="relative mx-auto mt-3 h-49 w-[calc(var(--wide)*var(--unit)+var(--split)-0.25rem)] shrink-0 [--split:1.25rem] [--unit:min(2.625rem,calc((100vw-4.75rem)/var(--wide)))]">
      {board.map((r, row) => sides.map((side) => r[side].map((k, n) => cap(k, side, row, n))))}
      {sides.map(thumb)}
    </div>
  );
};
