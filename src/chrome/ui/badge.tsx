import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap tabular-nums has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5",
  {
    variants: {
      variant: {
        default: "bg-muted text-foreground",
        raised: "bg-card text-foreground shadow-lift",
        glass: "bg-black/60 text-white",
        chosen: "bg-ring text-white",
        low: "bg-[#ffb340] text-black",
        out: "bg-[#d70015] text-white",
      },
      size: {
        sm: "h-5 px-1.5",
        default: "h-6",
        lg: "h-7 gap-1.5 px-2.5 text-sm",
        xl: "h-9 gap-2 px-4 text-[0.9375rem] font-medium",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, size }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }

