import type { LoginKind } from "./api";

// What a click would set off behind the scenes. Shown beside the cursor by HoverTip.
const whoAreYou = (kind?: LoginKind) =>
  kind === "jwt" ? "The API checks your token's signature" : "The API looks up your cookie in Redis";

export const tips = {
  home: "Asks the API for all events. Redis answers if someone asked recently.",
  search: "Asks the API for matching events. It tries Redis first, then PostgreSQL.",
  event: "Asks the API for this event. PostgreSQL looks up which seats are taken.",
  seat: "Sends nothing yet. Your browser just remembers your choice.",
  buy: (kind?: LoginKind) =>
    kind
      ? `${whoAreYou(kind)}, then PostgreSQL saves the ticket, unless the seat was just sold.`
      : "The API will refuse this, because no cookie says who you are.",
  openForm: "Only opens a form. Nothing is sent yet.",
  signUp: "Sends your password to the API, which hashes it. PostgreSQL saves only the hash.",
  logIn: "The API hashes what you typed and compares it with the hash in PostgreSQL.",
  logOut: (kind: LoginKind) =>
    kind === "jwt"
      ? "Clears the cookie. There is no session on the server to delete."
      : "Deletes your session from Redis, then clears the cookie.",
  myTickets: (kind: LoginKind) => `${whoAreYou(kind)}, then asks PostgreSQL for your tickets.`,
  ticket: "Fetches this ticket and checks that it belongs to you.",
  otherTicket: "The API finds the ticket, sees that it isn't yours, and refuses.",
  oldCookie: "Sends the cookie you had before logging out, as a thief would.",
  rush: "Sends 1,000 simulated buyers through the load balancer, all after 40 seats.",
  useSession: "Your cookie holds a random ID. Redis remembers whose it is.",
  useJwt: "Your cookie holds a signed token that says who you are. Redis isn't needed.",
  stopCopy: "This copy of the API stops answering. The load balancer sends its work to the others.",
  startCopy: "This copy starts answering again. The load balancer finds it within 5 seconds.",
  browser: "Your browser. It shows the page, keeps your cookies, and sends requests.",
  lb: "Nginx. It receives every request and hands it to one copy of the API.",
  api: "A copy of the API, the site's own program. It does the work behind every click.",
  redis: "Redis. Fast memory shared by all copies, for sessions and recent answers.",
  db: "PostgreSQL. The permanent record of users, events, and tickets.",
};
