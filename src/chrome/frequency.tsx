import { cn } from "cn";

const PLACE = / ([\d.]+)$/;
export const called = (name: string): string => name.replace(PLACE, "");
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
