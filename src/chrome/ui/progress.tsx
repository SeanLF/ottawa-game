import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cn } from "cn"

function Progress({ className, ...props }: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root data-slot="progress" className={cn("w-55", className)} {...props}>
      <ProgressPrimitive.Track data-slot="progress-track" className="h-0.75 w-full overflow-hidden rounded-full bg-current/25">
        <ProgressPrimitive.Indicator data-slot="progress-indicator" className="rounded-full bg-current transition-[width] duration-200 ease-out motion-reduce:transition-none" />
      </ProgressPrimitive.Track>
    </ProgressPrimitive.Root>
  )
}

export { Progress }
