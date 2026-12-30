import { useCallback, useEffect, useState } from "react";

const READ_MS = 2300;

// Moves through the scenes. A scene "lands" when its packet arrives, and only then
// does the reading time start.
export function useReplay(runId: string | undefined, count: number) {
  const [index, setIndex] = useState(0);
  const [landed, setLanded] = useState(true);
  const [playing, setPlaying] = useState(true);

  const go = useCallback((to: number) => {
    setIndex(to);
    setLanded(false);
  }, []);

  useEffect(() => {
    setIndex(0);
    setLanded(true);
    setPlaying(true);
  }, [runId]);

  const last = index >= count - 1;
  useEffect(() => {
    if (!playing || !landed || last || count === 0) return;
    const timer = setTimeout(() => go(index + 1), index === 0 ? READ_MS / 2 : READ_MS);
    return () => clearTimeout(timer);
  }, [playing, landed, last, index, count, go]);

  const next = useCallback(() => {
    setPlaying(false);
    if (index < count - 1) go(index + 1);
  }, [index, count, go]);
  const back = useCallback(() => {
    setPlaying(false);
    if (index > 0) go(index - 1);
  }, [index, go]);
  const toggle = useCallback(() => {
    if (last && landed) {
      setIndex(0);
      setLanded(true);
      setPlaying(true);
    } else setPlaying((was) => !was);
  }, [last, landed]);
  const land = useCallback(() => setLanded(true), []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, dialog") || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") back();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back]);

  return { index, landed, playing, last, next, back, toggle, land };
}
