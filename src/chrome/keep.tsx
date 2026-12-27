import { type ReactNode, useEffect } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";

/** Milliseconds until a part that broke is drawn again. */
const AGAIN = 1500;
const Gone = ({ resetErrorBoundary }: FallbackProps) => {
  useEffect(() => {
    const t = setTimeout(resetErrorBoundary, AGAIN);
    return () => clearTimeout(t);
  }, [resetErrorBoundary]);
  return null;
};
/** Keeps one broken part from taking the rest of the screen with it: only that part goes, and it comes back on its own. */
export const Keep = ({ children }: { children: ReactNode }) => (
  <ErrorBoundary
    FallbackComponent={Gone}
    onError={(e) => {
      console.error("a part of the screen broke", e);
    }}
  >
    {children}
  </ErrorBoundary>
);
