import { useState } from "react";
import type { Explanation } from "./explanations";

const SAVED = "explain-more";

// Remembers whether the longer explanations are wanted.
export function useExplain() {
  const [more, setMore] = useState(() => localStorage.getItem(SAVED) === "yes");
  function toggle() {
    localStorage.setItem(SAVED, more ? "no" : "yes");
    setMore(!more);
  }
  return { more, toggle };
}

export function ExplainButton({ more, toggle }: ReturnType<typeof useExplain>) {
  return (
    <button type="button" className="explain" aria-expanded={more} onClick={toggle}>
      {more ? "Explain less" : "Explain more"}
    </button>
  );
}

export function Explained({ how, why }: Explanation) {
  return (
    <div className="explained">
      <section><h3>How it works</h3><p>{how}</p></section>
      <section><h3>Why</h3><p>{why}</p></section>
    </div>
  );
}
