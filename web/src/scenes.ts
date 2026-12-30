import type { Run, Step } from "./api";

export type Place = "browser" | "lb" | "server" | "redis" | "db";

// One stop on the replay: where the packet lands, and what to say about it.
export type Scene = {
  place: Place;
  kind: string;
  ok: boolean;
  title: string;
  text: string;
  packet: string;
  code?: string;
  step?: Step;
};

// What each machine really is, matching docker-compose.yml.
export function factsFor(scene: Scene, server: string): string[] {
  const machine: Record<Place, string[]> = {
    browser: ["HTTP"],
    lb: ["Nginx 1.29", "lb:80", "Round robin", `Forwards to ${server}:3000`],
    server: ["Node.js 22 + Express 5", `${server}:3000`],
    redis: ["Redis 8", "redis:6379"],
    db: ["PostgreSQL 17", "db:5432"],
  };
  const ms = scene.step?.ms;
  return [...machine[scene.place], ...(ms === undefined ? [] : [`${ms} ms`])];
}

type Words = Omit<Scene, "kind" | "ok" | "code" | "step">;

export function scenesFor(run: Run): Scene[] {
  const reply: Scene = {
    place: "browser",
    kind: "reply",
    ok: run.status < 400,
    title: run.status < 400 ? "The page updates" : "The page shows the problem",
    text: `The whole trip took ${run.ms} ms.`,
    packet: String(run.status),
    code: `${run.request}\n→ ${run.status}`,
  };
  const sent: Scene = {
    place: "browser",
    kind: "send",
    ok: true,
    title: "Your browser sends a request",
    text: "Your click becomes a message to the site.",
    packet: run.request.split(" ")[0],
    code: run.request,
  };
  return [sent, ...run.steps.map(describe), reply];
}

function describe(step: Step): Scene {
  return { ...words(step), kind: step.type, ok: step.ok, code: step.code, step };
}

function words(step: Step): Words {
  const { ok } = step;
  switch (step.type) {
    case "lb.forward":
      return {
        place: "lb",
        packet: "request",
        title: `The load balancer picks ${step.server}`,
        text: "Three identical servers take turns, so no single one gets swamped.",
      };
    case "cache.read":
      return {
        place: "redis",
        packet: "seen this?",
        title: ok ? "The answer is already in memory" : "Not in memory yet",
        text: ok
          ? "Someone asked recently, so the database gets to rest."
          : "Nobody asked for this in the last 30 seconds. The server has to ask the database.",
      };
    case "events.read":
      return {
        place: "db",
        packet: "query",
        title: `The database finds ${step.count} ${step.count === 1 ? "event" : "events"}`,
        text: "It checks the events table for titles and venues that match.",
      };
    case "event.read":
      return {
        place: "db",
        packet: "query",
        title: "The database counts the seats",
        text: "Each seat is matched with its ticket, if it has one.",
      };
    case "cache.saved":
      return {
        place: "redis",
        packet: "keep a copy",
        title: "A copy is kept in memory",
        text: "For the next 30 seconds, anyone asking the same thing skips the database.",
      };
    case "input.checked":
      return {
        place: "server",
        packet: "form",
        title: ok ? "The server checks the form" : "The server refuses the form",
        text: ok ? "It never trusts what a browser sends." : `${step.problem}.`,
      };
    case "password.hashed":
      return {
        place: "server",
        packet: "password",
        title: "Your password is scrambled",
        text: "Random salt is mixed in, then it is hashed. There is no way to turn the result back.",
      };
    case "user.saved":
      return {
        place: "db",
        packet: "username + hash",
        title: ok ? "Only the hash is saved" : "That username is taken",
        text: ok
          ? "Your password is not stored anywhere. Even the site's owner can't read it."
          : "The database allows each username once.",
      };
    case "limit.checked":
      return {
        place: "redis",
        packet: "wrong tries?",
        title: ok ? "No sign of password guessing" : "Too many wrong passwords",
        text: ok
          ? `${step.fails} wrong tries in the last minute. The limit is ${step.max}.`
          : "Login is blocked for a minute, which makes guessing hopeless.",
      };
    case "user.found":
      return {
        place: "db",
        packet: "username",
        title: step.count ? "The database finds your account" : "No account with that name",
        text: step.count
          ? "It hands back the stored hash, never a password."
          : "The server still does the hashing work, so its timing doesn't give this away.",
      };
    case "password.compared":
      return {
        place: "server",
        packet: "stored hash",
        title: ok ? "The hashes match" : "The hashes don't match",
        text: ok
          ? "What you typed is hashed the same way. Same result, so it's you."
          : "What you typed gives a different result, so you stay logged out.",
      };
    case "session.created":
      return {
        place: "redis",
        packet: "session",
        title: "The server remembers you",
        text: "It makes a long random ID and notes that it belongs to you.",
      };
    case "cookie.set":
      return {
        place: "server",
        packet: "cookie",
        title: "The ID goes into a cookie",
        text: "HttpOnly means code on the page can't read it, so it is hard to steal.",
      };
    case "session.none":
      return {
        place: "server",
        packet: "no cookie",
        title: "The server doesn't know you",
        text: "The request came without a session cookie, so it goes no further.",
      };
    case "session.read":
      return {
        place: "redis",
        packet: "cookie",
        title: ok ? `The cookie says you are ${step.username}` : "That session no longer exists",
        text: ok
          ? "Your browser sent it along by itself. The server looks up who it belongs to."
          : "It expired or was logged out, so the cookie is worthless.",
      };
    case "ticket.saved":
      return {
        place: "db",
        packet: "ticket",
        title: ok ? `Seat ${step.seat} is yours` : "Someone got there first",
        text: ok
          ? "The ticket is saved under the user from your session, not a name your browser sent."
          : "The database allows one ticket per seat, even if two people click at the same instant.",
      };
    case "tickets.read":
      return {
        place: "db",
        packet: "query",
        title: `The database finds ${step.count} of your tickets`,
        text: "It only looks for tickets under your user ID.",
      };
    case "ticket.read":
      return {
        place: "db",
        packet: "query",
        title: step.count ? "The database finds the ticket" : "There is no such ticket",
        text: step.count ? "Finding it doesn't mean you may see it." : "The server answers the same way as for a ticket that isn't yours.",
      };
    case "owner.checked":
      return {
        place: "server",
        packet: "ticket",
        title: ok ? "The ticket belongs to you" : "This ticket isn't yours",
        text: ok
          ? "The owner on the ticket matches the user from your session."
          : "Being logged in is not enough. You get “not found”, which doesn't even reveal that it exists.",
      };
    case "session.deleted":
      return {
        place: "redis",
        packet: "forget me",
        title: "Your session is deleted",
        text: "A stolen copy of the old cookie is now worthless.",
      };
    case "cookie.cleared":
      return {
        place: "server",
        packet: "no cookie",
        title: "The cookie is cleared",
        text: "The reply tells your browser to throw it away.",
      };
    default:
      return { place: "server", packet: "", title: step.type, text: "" };
  }
}
