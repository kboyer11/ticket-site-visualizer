import { type FormEvent, useCallback, useEffect, useState } from "react";
import { AccountDialog } from "./AccountDialog";
import { call, currentUser, type EventDetails, type EventSummary, type Reply, type Run, type User } from "./api";
import { Panel } from "./Panel";
import { Poster } from "./Poster";

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

export function App() {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [searched, setSearched] = useState("");
  const [search, setSearch] = useState("");
  const [seatsLeft, setSeatsLeft] = useState<Record<number, number>>({});
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<"login" | "signup" | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState("");

  // Sends a request, and hands the side panel what happened.
  const send = useCallback(async <T,>(request: () => Promise<Reply<T>>): Promise<T | undefined> => {
    setError("");
    try {
      const reply = await request();
      setRun(reply.run);
      if (reply.error) setError(reply.error);
      return reply.data;
    } catch {
      setError("The site is not responding. Try again.");
    }
  }, []);

  const loadEvents = useCallback(
    async (text: string) => {
      const query = text.trim();
      const found = await send(() => call<EventSummary[]>("GET", query ? `/events?q=${encodeURIComponent(query)}` : "/events"));
      if (found) {
        setEvents(found);
        setSearched(query);
      }
    },
    [send],
  );

  useEffect(() => {
    void loadEvents("");
    currentUser().then(setUser, () => {});
  }, [loadEvents]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    void loadEvents(search);
  }

  async function showSeats(id: number) {
    const event = await send(() => call<EventDetails>("GET", `/events/${id}`));
    if (event) setSeatsLeft((all) => ({ ...all, [id]: event.seats.filter((seat) => !seat.taken).length }));
  }

  async function logOut() {
    if (await send(() => call("POST", "/logout"))) setUser(null);
  }

  return (
    <div className="split">
      <div className="site">
        <header>
          <a href="/" className="logo">Front Row</a>
          <nav>
            {user ? (
              <>
                <span className="who">{user.username}</span>
                <button type="button" onClick={logOut}>Log out</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setAccount("login")}>Log in</button>
                <button type="button" className="primary" onClick={() => setAccount("signup")}>Sign up</button>
              </>
            )}
          </nav>
        </header>

        <main>
          <form className="search" role="search" onSubmit={onSearch}>
            <input id="search" type="search" aria-label="Search events or venues" placeholder="Search events or venues" value={search} maxLength={50} onChange={(e) => setSearch(e.target.value)} />
            <button className="primary">Search</button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
          {searched && events && (
            <h1 className="results">{events.length ? `Results for “${searched}”` : `Nothing found for “${searched}”`}</h1>
          )}
          <ul className={searched ? "events" : "events featured"}>
            {events?.map((event) => (
              <li key={event.id}>
                <Poster title={event.title} />
                <div className="info">
                  <h2>{event.title}</h2>
                  <p>{day.format(new Date(event.startsAt))}<br />{event.venue}</p>
                  <button type="button" onClick={() => showSeats(event.id)}>
                    {event.id in seatsLeft ? `${seatsLeft[event.id]} seats left` : `Tickets $${event.price}`}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </main>
        {account && (
          <AccountDialog
            mode={account}
            onMode={setAccount}
            onRun={setRun}
            onDone={(who) => { setUser(who); setAccount(null); }}
            onClose={() => setAccount(null)}
          />
        )}
      </div>
      <Panel run={run} loggedIn={user !== null} />
    </div>
  );
}
