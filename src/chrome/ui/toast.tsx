import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";

const ToastProvider = ToastPrimitive.Provider;

function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={cn("w-88 max-w-[calc(100vw-1.75rem)] outline-none", className)}
      {...props}
    />
  );
}

/** All of them lie open one over the other, because a controller has no pointer to spread a pile with. */
function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      swipeDirection={["right", "up"]}
      className={cn(
        "absolute top-0 right-0 [anchor-name:--news] z-[calc(100-var(--toast-index))] w-full rounded-2xl bg-card text-sm text-card-foreground shadow-lift select-none [transition:translate_.35s_var(--ease-sheet),opacity_.25s] [translate:var(--toast-swipe-movement-x)_calc((var(--toast-offset-y)+var(--toast-index)*.5rem)+var(--toast-swipe-movement-y))]",
        "data-starting-style:opacity-0 data-starting-style:[translate:1.5rem_0] data-ending-style:opacity-0 data-ending-style:[translate:1.5rem_calc(var(--toast-offset-y)+var(--toast-index)*.5rem)] data-limited:pointer-events-none data-limited:opacity-0 data-swiping:[transition:none] motion-reduce:[transition:opacity_.25s]",
        className,
      )}
      {...props}
    />
  );
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn("flex items-start gap-3 px-3.5 py-3", className)}
      {...props}
    />
  );
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      render={<p />}
      className={cn("text-[.9375rem] leading-5 font-semibold text-pretty", className)}
      {...props}
    />
  );
}

function ToastDescription({ className, ...props }: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn("mt-0.5 text-sm leading-4.5 text-pretty", className)}
      {...props}
    />
  );
}

export { ToastProvider, ToastViewport, Toast, ToastContent, ToastTitle, ToastDescription };
