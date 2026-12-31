import type { Scene } from "./scenes";

export type Explanation = { how: string; why: string };

// The longer, technical story behind each step, shown when "Explain more" is on.
export function explain({ kind, ok, failed, step }: Scene): Explanation {
  switch (kind) {
    case "send":
      return {
        how: "JavaScript on the page calls fetch(), which sends an HTTP request: a method such as GET or POST, an address, and headers. The browser adds your cookies on its own.",
        why: "Anyone can change the code running in their own browser. Decisions about logins and tickets have to be made on a server they can't touch.",
      };
    case "lb.forward":
      return failed
        ? {
            how: "Nginx tried to open a connection and was refused, so it gave the same request to the next copy. It leaves the silent copy alone for 5 seconds, then tries it again.",
            why: "Servers crash, and they restart for updates. Moving on to another copy means visitors don't see an error.",
          }
        : {
            how: "Nginx is the one address visitors use. It keeps a list of the API copies and gives each request to the next one on the list. That is called round robin.",
            why: "One copy can only handle so much. Three can take more traffic, and the site survives if one of them stops.",
          };
    case "cache.read":
      return {
        how: "Redis keeps data in RAM as pairs of keys and values. Here the key is your search, and the value is the finished list of events.",
        why: ok
          ? "Reading a ready answer saves the database from repeating the same query. The trade-off is that the list can be up to 30 seconds old."
          : "Checking first costs very little. Once the answer is stored, everyone who asks for the same thing skips the database.",
      };
    case "events.read":
      return {
        how: "The server sends SQL with your search text kept separate, as $1. ILIKE matches any part of a title or venue and ignores capitals.",
        why: "Text that is kept separate can never run as a command. That blocks SQL injection, one of the oldest attacks on websites.",
      };
    case "event.read":
      return {
        how: "The query joins two tables: every seat, with its ticket if it has one. A seat without a ticket is free.",
        why: "This answer is not cached. Seats can sell at any second, and an old answer would offer seats that are already gone.",
      };
    case "cache.saved":
      return {
        how: "The result is stored with an expiry of 30 seconds. After that, Redis deletes it by itself.",
        why: "An expiry keeps the cache from going stale. Nothing has to remember to clean up when an event changes.",
      };
    case "input.checked":
      return {
        how: "The server checks that every value has the right type and format before using it.",
        why: "The page checks too, but anyone can skip the page and send a request directly. Only the server's check can be relied on.",
      };
    case "password.hashed":
      return {
        how: "scrypt mixes your password with 16 random bytes, called a salt, and uses about 128 MB of memory on purpose. The salt is stored beside the result, so the same steps can be repeated when you log in.",
        why: "If the database ever leaks, attackers have to guess passwords one by one, and every guess is slow. The salt gives two people with the same password different hashes.",
      };
    case "user.saved":
      return {
        how: ok
          ? "INSERT adds one row to the users table. PostgreSQL writes it to disk before it says yes, so it survives a crash."
          : "The username column has a UNIQUE rule. Another row already has this name, so PostgreSQL refuses the INSERT.",
        why: "The rule lives in the database, not in the API. Two people who sign up with one name at the same moment can't both succeed, even on different copies.",
      };
    case "limit.checked":
      return {
        how: "Redis counts wrong passwords for this username and network address. After 5, logins are refused until a minute after the last wrong one.",
        why: "Without a limit, a program could try thousands of common passwords against one account.",
      };
    case "user.found":
      return {
        how: "PostgreSQL finds the row by username. An index on that column keeps this fast, even with millions of users.",
        why: step?.count
          ? "The server needs the stored salt and hash to check your password. It can't look up the password itself, because that was never saved."
          : "You get the same message as for a wrong password. Saying which one was wrong would tell attackers which accounts exist.",
      };
    case "password.compared":
      return {
        how: "The server runs scrypt again with the stored salt, then compares the two results. The comparison takes the same time wherever they differ, so timing gives no hints.",
        why: "A hash can't be turned back into a password. The only way to check one is to hash it again and see if the result is the same.",
      };
    case "session.created":
      return {
        how: "The ID is 32 random bytes, far too many to guess. Redis stores a hash of the ID with your user ID and name, and drops it after 7 days.",
        why: "HTTP treats every request as if it came from a stranger. The session lets the server recognize you without asking for your password each time.",
      };
    case "session.none":
      return {
        how: "The server looked for a login cookie in the request's headers and found none. It answers 401, which means “log in first”.",
        why: "This check runs before anything else, so a stranger's request never reaches the tickets.",
      };
    case "session.read":
      return {
        how: "The server hashes the ID from your cookie and looks that up in Redis, which answers with your user ID and name.",
        why: ok
          ? "All copies of the API share one Redis, so any of them can recognize you. The cost is a lookup on every request."
          : "Sessions live on the server, so deleting one ends the login at once, even for a stolen cookie.",
      };
    case "session.deleted":
      return {
        how: "DEL removes the entry from Redis. The ID in the cookie now points to nothing.",
        why: "If someone had copied your cookie, this stops them too. It is the main advantage of sessions over JWTs.",
      };
    case "token.signed":
      return {
        how: "The payload holds your user ID, your name, and an expiry one hour away. The server signs it with HMAC-SHA256, using a secret that only the API has.",
        why: "Any copy can check the token by itself. That suits systems made of many services, where sharing one session store is awkward.",
      };
    case "token.checked":
      return ok
        ? {
            how: "The server works out the signature again from the header and payload, using its secret. If it matches, nobody has changed them.",
            why: "This saves a lookup on every request. The trade-off is that the server can't take a token back before it expires.",
          }
        : {
            how: "Either the signature didn't match the contents, or the expiry time has passed.",
            why: "Anyone can read and edit a token's payload. Without the secret, they can't make a signature that fits.",
          };
    case "token.kept":
      return {
        how: "The API has no record of the tokens it signed. All it can do is ask your browser to forget this one.",
        why: "This is the price of skipping the lookup. Real sites use short expiry times, or keep a list of cancelled tokens, which brings the lookup back.",
      };
    case "cookie.set":
      return {
        how: "The reply carries a Set-Cookie header. From now on, your browser attaches the cookie to every request to this site.",
        why: "HttpOnly hides it from JavaScript, so injected code can't read it. SameSite=Lax stops other sites from submitting forms as you.",
      };
    case "cookie.cleared":
      return {
        how: "The server sends the cookie again with an expiry date in the past, so the browser deletes it.",
        why: "Cookies belong to the browser, so a server can only ask. That is why it matters whether the login is also ended on the server.",
      };
    case "ticket.saved":
      return {
        how: ok
          ? "INSERT adds a row with the event, the seat, and your user ID. A UNIQUE rule covers the event and seat together."
          : "Another row already has this event and seat, so PostgreSQL refuses with error 23505. The API turns that into 409 Conflict.",
        why: "The API doesn't check first whether the seat is free. Someone could buy it between the check and the save. The rule makes checking and saving one single step.",
      };
    case "tickets.read":
      return {
        how: "The WHERE clause uses the user ID from your login. An index on that column finds your rows without reading everyone else's.",
        why: "The ID never comes from the page or its address, so changing those can't show you another person's tickets.",
      };
    case "ticket.read":
      return {
        how: "The ticket is found by its number alone. The row also says who owns it.",
        why: "Finding a ticket and being allowed to see it are separate questions. The next step decides the second one.",
      };
    case "owner.checked":
      return {
        how: ok
          ? "The server compares the owner on the ticket with the user from your login. They are the same."
          : "The server compares the owner on the ticket with the user from your login. They differ, so it answers 404 Not Found.",
        why: "Ticket numbers are easy to guess: just change the one in the address. Forgetting this check is among the most common security holes on the web.",
      };
    case "reply":
      return ok
        ? {
            how: "The API answers with a status code and data in JSON. JavaScript on the page reads it and redraws only what changed.",
            why: "Only the data travels, not a whole new page, so the site feels quick.",
          }
        : {
            how: "The API answers with a status code and a short message in JSON. The page shows the message.",
            why: "The code says what went wrong: 4xx means the request was refused, 5xx means the server itself failed.",
          };
    default:
      return { how: "", why: "" };
  }
}

export const RUSH: Explanation = {
  how: "Each buyer is a real HTTP request with its own session, arriving at a random moment within 10 seconds. They pick seats at random, so many of them want the same one.",
  why: "Big ticket sales go wrong in two ways: too much traffic, and one seat sold twice. The load balancer spreads the traffic, and a database rule prevents the second sale.",
};
