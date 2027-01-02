import { type ReactNode, useEffect } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";

const AGAIN = 1500;
const Gone = ({ resetErrorBoundary }: FallbackProps) => {
  useEffect(() => {
    const t = setTimeout(resetErrorBoundary, AGAIN);
    return () => clearTimeout(t);
  }, [resetErrorBoundary]);
  return null;
};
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
