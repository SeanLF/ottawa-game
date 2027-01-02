import { cn } from "cn";
import { useSyncExternalStore } from "react";
import { world } from "../../base/core/world-settings.ts";
import { Sf } from "../../interface/hud/glyphs.tsx";
import { pure, ready } from "./appearance-recipe.ts";
import { ones } from "./people.ts";
import { pictureOf } from "./pictures.ts";

export const Faces = ({ className, chosen }: { className?: string; chosen?: () => void }) => {
  const now = useSyncExternalStore(world.on, () => pure(world.get().who));
  return (
    <ul className={cn("grid gap-2.5", className)}>
      {ones.map(({ id, looks }) => (
        <li key={id}>
          <button
            type="button"
            aria-label={looks}
            aria-current={id === now || undefined}
            onClick={() => {
              world.set({ who: ready(id) });
              chosen?.();
            }}
            className={cn(
              "relative block w-full overflow-hidden rounded-2xl bg-muted outline-none transition-[scale] duration-120 ease-sheet hover:bg-pressed active:scale-97 motion-reduce:transition-none in-data-[by=keys]:focus:ringing",
              id === now && "bg-pressed",
            )}
          >
            <img
              src={pictureOf(id)}
              alt=""
              width={320}
              height={400}
              draggable={false}
              className="aspect-4/5 w-full object-cover"
            />
            {id === now && (
              <span className="absolute top-2 left-2 grid size-5.5 place-items-center rounded-full bg-[#34c759] text-white">
                <Sf name="checkmark" className="size-3.5" />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
};
