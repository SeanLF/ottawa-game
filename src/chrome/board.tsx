import { cn } from "cn";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { input } from "../core/controls";
import { glyphs } from "../controls/family.ts";
import { Hint, Sf } from "./glyphs";
import { board, type Key, keyAt, push, rest, type Side, spotOf, step, wide } from "./split.ts";
import { useFrame, useView } from "./view";

const sides: Side[] = ["left", "right"],
  trigger = { left: "Gamepad_LeftTriggerAxis", right: "Gamepad_RightTriggerAxis" } as const;
const homes = { left: spotOf("left", "f"), right: spotOf("right", "j") };
/** The keyboard on the screen, a half for each thumb, every key as wide as the others. Space and delete are buttons of the controller, so they are no keys. `more`: what else the buttons do here, beside typing. */
export const Board = ({
  press,
  more,
}: {
  press: (name: string) => void;
  more: { action: string; says?: string }[];
}) => {
  const family = useView("family"),
    badge = (side: Side) => glyphs[family][trigger[side]]?.[0],
    [at, setAt] = useState(homes),
    root = useRef<HTMLDivElement>(null),
    now = useRef(at),
    held = useRef({ left: rest, right: rest });
  useEffect(() => {
    for (const side of sides) input.on(`${side}type`, () => press(keyAt(side, now.current[side]).name));
  });
  useFrame((dt) => {
    for (const side of sides) {
      const [next, way] = push(held.current[side], input.stick(`${side}hand`), dt);
      held.current[side] = next;
      if (way) {
        now.current = { ...now.current, [side]: step(side, now.current[side], way) };
        setAt(now.current);
      }
      root.current?.querySelector(`[data-hand=${side}]`)?.toggleAttribute("data-lit", input.down.has(trigger[side]));
    }
  });
  const spot = (k: Key, side: Side, row: number) => ({
    style: { "--x": k.x, "--w": k.wide, "--row": row } as CSSProperties,
    className: cn(
      "absolute top-[calc(var(--row)*var(--key))] left-[calc(var(--x)*var(--key))] flex h-[calc(var(--key)-0.3125rem)] w-[calc(var(--w)*var(--key)-0.3125rem)] items-center justify-center rounded-[0.625rem] text-xl",
      side === "right" && "ml-(--split)",
    ),
  });
  const cap = (k: Key, side: Side, row: number, n: number) => {
    const { style, className } = spot(k, side, row);
    return (
      <span
        key={`${side} ${row} ${n}`}
        style={style}
        className={cn(className, "bg-raised shadow-[0_0_0_.5px_#0000002e,0_1px_1px_#0000001f]")}
      >
        {k.name}
      </span>
    );
  };
  const thumb = (side: Side) => {
    const k = keyAt(side, at[side]),
      { style, className } = spot(k, side, at[side].row);
    return (
      <span
        key={side}
        data-hand={side}
        style={style}
        className={cn(
          className,
          "z-10 bg-ring font-semibold text-white shadow-aim transition-[top,left,width,scale,filter] duration-120 ease-sheet data-lit:scale-98 data-lit:brightness-85 motion-reduce:transition-none",
        )}
      >
        {k.name}
        <span className="absolute -top-4.5 -right-4 grid *:col-start-1 *:row-start-1">
          <Sf name={`${badge(side)}.fill`} className="size-9.5 text-white" />
          <Sf name={`${badge(side)}`} className="size-9.5 text-ring" />
        </span>
      </span>
    );
  };
  return (
    <div
      ref={root}
      aria-hidden
      style={{ "--wide": wide } as CSSProperties}
      className="mx-auto mt-3 w-[calc(var(--wide)*var(--key)+var(--split)-0.3125rem)] shrink-0 [--split:1.75rem]"
    >
      <div className="relative h-[calc(4*var(--key))]">
        {board.map((r, row) => sides.map((side) => r[side].map((k, n) => cap(k, side, row, n))))}
        {sides.map(thumb)}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1">
        <Hint actions={["lefthand", "righthand"]} says="Choose" />
        <Hint actions={["lefttype", "righttype"]} says="Type" />
        <Hint actions={["space"]} />
        <Hint actions={["erase"]} />
        {more.map(({ action, says }) => (
          <Hint key={action} actions={[action]} says={says} />
        ))}
      </div>
    </div>
  );
};
