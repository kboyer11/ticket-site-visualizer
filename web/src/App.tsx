import { useCallback, useEffect, useRef, useState } from "react";
import { AccountDialog } from "./AccountDialog";
import { call, currentUser, type Rush, type Run, stoppedServer, type User } from "./api";
import { EventPage } from "./EventPage";
import { Home } from "./Home";
import { Panel } from "./Panel";
import { RushView } from "./RushView";
import type { Send } from "./send";
import { TicketPage, TicketsPage } from "./TicketPages";
import { useRoute } from "./useRoute";

export function App() {
  const route = useRoute();
  const [user, setUser] = useState<User | null | undefined>(); // undefined until we know
  const [account, setAccount] = useState<"login" | "signup" | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [rush, setRush] = useState<Rush | null>(null);
  const [stopped, setStopped] = useState<string | null>(null);
  const [error, setError] = useState("");
  const site = useRef<HTMLDivElement>(null);

  const show = useCallback((next: Run) => {
    setRun(next);
    setRush(null);
  }, []);

  const send: Send = useCallback(
    async (request, quiet = false) => {
      if (!quiet) setError("");
      try {
        const reply = await request();
        if (!quiet) {
          show(reply.run);
          if (reply.run.status === 401) {
            setUser(null);
            setAccount("login");
          } else if (reply.error) setError(reply.error);
        }
        return reply.data;
      } catch {
        setError("The site is not responding. Try again.");
      }
    },
    [show],
  );

  useEffect(() => {
    currentUser().then(setUser, () => setUser(null));
    stoppedServer().then(setStopped, () => {});
  }, []);

  const page = JSON.stringify(route);
  useEffect(() => {
    site.current?.scrollTo(0, 0);
    setError("");
  }, [page]);

  async function logOut() {
    if (await send(() => call("POST", "/logout"))) setUser(null);
  }

  async function startRush() {
    setError("");
    try {
      const reply = await call<Rush>("POST", "/rush");
      if (reply.data) setRush(reply.data);
      else setError(reply.error!);
    } catch {
      setError("The site is not responding. Try again.");
    }
  }

  const login = () => setAccount("login");
  return (
    <div className="split">
      <div className="site" ref={site}>
        <header>
          <a href="#/" className="logo">Front Row</a>
          <nav>
            <button type="button" onClick={startRush}>Simulate a rush</button>
            {user && (
              <>
                <a className="button" href="#/tickets">My tickets</a>
                <span className="who">{user.username}</span>
                <button type="button" onClick={logOut}>Log out</button>
              </>
            )}
            {user === null && (
              <>
                <button type="button" onClick={login}>Log in</button>
                <button type="button" className="primary" onClick={() => setAccount("signup")}>Sign up</button>
              </>
            )}
          </nav>
        </header>
        <main>
          {error && <p className="error" role="alert">{error}</p>}
          {route.page === "home" && <Home send={send} />}
          {route.page === "event" && <EventPage key={route.id} id={route.id} send={send} />}
          {route.page === "tickets" && user !== undefined && <TicketsPage user={user} send={send} onLogin={login} />}
          {route.page === "ticket" && user !== undefined && <TicketPage key={route.id} id={route.id} user={user} send={send} onLogin={login} />}
        </main>
        {account && (
          <AccountDialog
            mode={account}
            onMode={setAccount}
            onRun={show}
            onDone={(who) => { setUser(who); setAccount(null); }}
            onClose={() => setAccount(null)}
          />
        )}
      </div>
      {rush ? (
        <aside className="panel" aria-label="Simulated rush"><RushView rush={rush} stopped={stopped} onStopped={setStopped} /></aside>
      ) : (
        <Panel run={run} loggedIn={Boolean(user)} stopped={stopped} onStopped={setStopped} />
      )}
    </div>
  );
}
