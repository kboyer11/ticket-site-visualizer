import { useCallback, useEffect, useState } from "react";

// Moves through the steps of one click, only when asked. A step "lands" when its packet arrives.
export function useReplay(runId: string | undefined, count: number) {
  // A new click sends its request to the load balancer straight away, then waits.
  const start = { runId, index: Math.min(1, Math.max(0, count - 1)), landed: count < 2 };
  const [state, setState] = useState(start);
  if (state.runId !== runId) setState(start);
  const { index, landed } = state;

  const go = useCallback(
    (to: number) => {
      if (to >= 0 && to < count && to !== index) setState({ runId, index: to, landed: to === 0 });
    },
    [runId, count, index],
  );
  const land = useCallback(() => setState((now) => ({ ...now, landed: true })), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, dialog") || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  return { index, landed, go, land };
}
