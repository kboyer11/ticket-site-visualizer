import { useCallback, useEffect, useRef, useState } from "react";
import { AccountDialog } from "./AccountDialog";
import { call, currentUser, type LoginKind, type Rush, type Run, type ShownRun, stoppedServer, type User } from "./api";
import { EventPage } from "./EventPage";
import { Home } from "./Home";
import { HoverTip } from "./HoverTip";
import { Panel } from "./Panel";
import { RushView } from "./RushView";
import type { Send } from "./send";
import { TicketPage, TicketsPage } from "./TicketPages";
import { tips } from "./tips";
import { TitleBar } from "./TitleBar";
import { useRoute } from "./useRoute";

const SAVED_KIND = "login-kind";

export function App() {
  const route = useRoute();
  const [user, setUser] = useState<User | null | undefined>(); // undefined until we know
  const [account, setAccount] = useState<"login" | "signup" | null>(null);
  const [run, setRun] = useState<ShownRun | null>(null);
  const [rush, setRush] = useState<Rush | null>(null);
  const [stopped, setStopped] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [wanted, setWanted] = useState<LoginKind>(() => (localStorage.getItem(SAVED_KIND) === "jwt" ? "jwt" : "session"));
  const [busy, setBusy] = useState(false);
  const [oldCookie, setOldCookie] = useState<string | null>(null); // offered after logging out, then the outcome
  const site = useRef<HTMLDivElement>(null);
  const held = user?.kind ?? null;
  const heldNow = useRef(held);
  heldNow.current = held;

  // The panel follows clicks, so it stays still while the page first loads.
  const clicked = useRef(false);
  useEffect(() => {
    const onUse = () => { clicked.current = true; };
    const events = ["pointerdown", "keydown", "hashchange"];
    for (const name of events) window.addEventListener(name, onUse);
    return () => { for (const name of events) window.removeEventListener(name, onUse); };
  }, []);

  const show = useCallback((next: Run) => {
    if (!clicked.current) return;
    setRun({ ...next, heldBefore: heldNow.current });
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
    if (!(await send(() => call("POST", "/logout")))) return;
    setUser(null);
    setOldCookie("");
  }

  function loggedIn(who: User) {
    setUser(who);
    setAccount(null);
    setOldCookie(null);
  }

  // Swaps the current login too, so the difference shows on the very next click.
  async function chooseKind(kind: LoginKind) {
    localStorage.setItem(SAVED_KIND, kind);
    setWanted(kind);
    if (!user) return;
    setBusy(true);
    const who = await send(() => call<User>("POST", "/login/kind", { kind }));
    if (who) setUser(who);
    setBusy(false);
  }

  async function tryOldCookie() {
    setError("");
    try {
      const reply = await call<{ username: string }>("POST", "/old-cookie");
      show(reply.run);
      setOldCookie(reply.data ? `The old token still works. The server thinks it's ${reply.data.username}.` : `${reply.error}.`);
    } catch {
      setError("The site is not responding. Try again.");
    }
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
    <div className="page">
    <HoverTip />
    <TitleBar runId={run?.id} kind={held ?? wanted} busy={busy} onKind={chooseKind} />
    <div className="split">
      <div className="left">
      <div className="site" ref={site}>
        <header>
          <a href="#/" className="logo" data-tip={tips.home}>Front Row</a>
          <nav>
            <button type="button" data-tip={tips.rush} onClick={startRush}>Simulate a rush</button>
            {user && (
              <>
                <a className="button" href="#/tickets" data-tip={tips.myTickets(user.kind)}>My tickets</a>
                <span className="who">{user.username}</span>
                <button type="button" data-tip={tips.logOut(user.kind)} onClick={logOut}>Log out</button>
              </>
            )}
            {user === null && (
              <>
                <button type="button" data-tip={tips.openForm} onClick={login}>Log in</button>
                <button type="button" className="primary" data-tip={tips.openForm} onClick={() => setAccount("signup")}>Sign up</button>
              </>
            )}
          </nav>
        </header>
        <main>
          {error && <p className="error" role="alert">{error}</p>}
          {oldCookie !== null && !user && (
            <div className="notice" role="status">
              <p>{oldCookie || "You are logged out. What if someone had copied your cookie?"}</p>
              <button type="button" data-tip={tips.oldCookie} onClick={tryOldCookie}>Try the old cookie</button>
            </div>
          )}
          {route.page === "home" && <Home send={send} />}
          {route.page === "event" && <EventPage key={route.id} id={route.id} kind={user?.kind} send={send} />}
          {route.page === "tickets" && user !== undefined && <TicketsPage user={user} send={send} onLogin={login} />}
          {route.page === "ticket" && user !== undefined && <TicketPage key={route.id} id={route.id} user={user} send={send} onLogin={login} />}
        </main>
      </div>
        {account && (
          <AccountDialog
            mode={account}
            kind={wanted}
            onMode={setAccount}
            onRun={show}
            onDone={loggedIn}
            onClose={() => setAccount(null)}
          />
        )}
      </div>
      {rush ? (
        <aside className="panel" aria-label="Simulated rush"><RushView rush={rush} stopped={stopped} onStopped={setStopped} /></aside>
      ) : (
        <Panel run={run} held={held} stopped={stopped} onStopped={setStopped} />
      )}
    </div>
    </div>
  );
}
