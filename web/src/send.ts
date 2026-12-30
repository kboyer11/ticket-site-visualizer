import { useEffect } from "react";
import type { Reply } from "./api";

// Sends a request and shows its steps in the side panel. "quiet" leaves the panel alone.
export type Send = <T>(request: () => Promise<Reply<T>>, quiet?: boolean) => Promise<T | undefined>;

// Loads a page's data. Starting on a timer keeps React's double run in development
// from sending the request twice.
export function useLoad(load: (isCurrent: () => boolean) => void, deps: unknown[]) {
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => load(() => current));
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, deps);
}

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

// Show times are stored as the venue's local time.
export const dayOf = (startsAt: string) => day.format(new Date(startsAt));
export const timeOf = (startsAt: string) => time.format(new Date(startsAt));
