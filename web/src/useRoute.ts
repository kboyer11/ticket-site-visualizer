import { useSyncExternalStore } from "react";

export type Route =
  | { page: "home" }
  | { page: "event"; id: number }
  | { page: "tickets" }
  | { page: "ticket"; id: number };

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const [, name, id] = hash.split("/");
  if (name === "events" && /^\d+$/.test(id)) return { page: "event", id: Number(id) };
  if (name === "tickets" && /^\d+$/.test(id)) return { page: "ticket", id: Number(id) };
  if (name === "tickets") return { page: "tickets" };
  return { page: "home" };
}
