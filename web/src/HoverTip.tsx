import { useEffect, useLayoutEffect, useRef, useState } from "react";

const DELAY_MS = 250;
const GAP = 16;
const EDGE = 8;

type Tip = { text: string; x: number; y: number };

const textOf = (target: EventTarget | null) =>
  (target instanceof Element && target.closest("[data-tip]")?.getAttribute("data-tip")) || null;

// One popup for the whole page. Anything with a data-tip attribute gets it, beside the
// cursor, or below the item when it is reached with the keyboard.
export function HoverTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over: string | null = null; // the text for the item under the cursor
    let at = { x: 0, y: 0 };

    function hide() {
      clearTimeout(timer);
      setTip(null);
    }
    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      at = { x: event.clientX, y: event.clientY };
      const text = textOf(event.target);
      if (text !== over) {
        hide();
        over = text;
        if (text) timer = setTimeout(() => setTip({ text, ...at }), DELAY_MS);
      } else {
        setTip((now) => now && { ...now, ...at });
      }
    }
    function onFocus(event: FocusEvent) {
      const item = event.target as Element;
      const text = textOf(item);
      if (!text || !item.matches(":focus-visible")) return;
      const { left, bottom } = item.getBoundingClientRect();
      setTip({ text, x: left, y: bottom - GAP / 2 });
    }
    function onLeave() {
      over = null;
      hide();
    }
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && hide();

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", onKey);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("scroll", hide, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // Stay inside the window: flip above the cursor, and slide in from the right edge.
  useLayoutEffect(() => {
    if (!tip || !box.current) return;
    const { offsetWidth: width, offsetHeight: height } = box.current;
    const below = tip.y + GAP + height + EDGE <= innerHeight;
    const x = Math.max(EDGE, Math.min(tip.x + GAP, innerWidth - width - EDGE));
    const y = Math.max(EDGE, below ? tip.y + GAP : tip.y - GAP / 2 - height);
    box.current.style.transform = `translate(${x}px, ${y}px)`;
  }, [tip]);

  return tip && <div ref={box} className="tip" role="tooltip">{tip.text}</div>;
}
