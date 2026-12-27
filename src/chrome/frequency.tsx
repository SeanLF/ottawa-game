import { cn } from "cn";

const PLACE = / ([\d.]+)$/;
/** The name of a station without its place on the dial. */
export const called = (name: string): string => name.replace(PLACE, "");
/** A station goes by its place on the dial. Its logo is its own, and would look as if it had a part in this. */
export const Frequency = ({ name, className }: { name: string; className?: string }) => (
  <span
    className={cn(
      "grid shrink-0 place-items-center rounded-md bg-muted font-bold tracking-tight tabular-nums",
      className,
    )}
  >
    {PLACE.exec(name)?.[1]}
  </span>
);
