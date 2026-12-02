// Closing or reloading the tab asks first while something would be lost or left halfway: a stage this device runs
// (usePipelineRun.ts), an import on its way (App.tsx). Browsers show their own text, not ours.

import { useEffect } from "react";

export function useLeaveWarning(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
