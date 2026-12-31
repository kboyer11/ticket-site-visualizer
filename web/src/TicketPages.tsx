import { useRef, useState } from "react";
import { call, type Ticket, type User } from "./api";
import { Poster } from "./Poster";
import { tips } from "./tips";
import { dayOf, type Send, timeOf, useLoad } from "./send";

// Belongs to maya, the sample customer added by db/init.sql.
const SOMEONE_ELSES_TICKET = 1;

type Props = { user: User | null; send: Send; onLogin: () => void };

function LoginFirst({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="empty">
      <h1>Log in to see your tickets</h1>
      <button type="button" className="primary" data-tip={tips.openForm} onClick={onLogin}>Log in</button>
    </div>
  );
}

// After logging in on this page, the side panel should keep showing the login.
function useJustLoggedIn(user: User | null) {
  const waiting = useRef(false);
  if (!user) waiting.current = true;
  return () => {
    const was = waiting.current;
    waiting.current = false;
    return was;
  };
}

export function TicketsPage({ user, send, onLogin }: Props) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const justLoggedIn = useJustLoggedIn(user);

  useLoad(async (isCurrent) => {
    if (!user) return setTickets(null);
    const found = await send(() => call<Ticket[]>("GET", "/tickets"), justLoggedIn());
    if (found && isCurrent()) setTickets(found);
  }, [user?.id, send]);

  if (!user) return <LoginFirst onLogin={onLogin} />;
  if (!tickets) return null;
  return (
    <>
      <h1 className="results">{tickets.length ? "My tickets" : "No tickets yet"}</h1>
      <ul className="tickets">
        {tickets.map((ticket) => (
          <li key={ticket.id}><a href={`#/tickets/${ticket.id}`} data-tip={tips.ticket} aria-label={`${ticket.title}, seat ${ticket.seat}`}><Stub ticket={ticket} /></a></li>
        ))}
      </ul>
      {!tickets.length && <a className="button primary" href="#/" data-tip={tips.home}>Find an event</a>}
      <a className="button snoop" data-tip={tips.otherTicket} href={`#/tickets/${SOMEONE_ELSES_TICKET}`}>Try to open someone else's ticket</a>
    </>
  );
}

export function TicketPage({ id, user, send, onLogin }: Props & { id: number }) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [refused, setRefused] = useState(false);
  const justLoggedIn = useJustLoggedIn(user);

  useLoad(async (isCurrent) => {
    if (!user) return setTicket(null);
    const found = await send(() => call<Ticket>("GET", `/tickets/${id}`), justLoggedIn());
    if (!isCurrent()) return;
    setTicket(found ?? null);
    setRefused(!found);
  }, [id, user?.id, send]);

  if (!user) return <LoginFirst onLogin={onLogin} />;
  return (
    <>
      {ticket && <div className="tickets single"><Stub ticket={ticket} /></div>}
      {(ticket || refused) && <a className="button" href="#/tickets" data-tip={tips.myTickets(user.kind)}>My tickets</a>}
    </>
  );
}

function Stub({ ticket }: { ticket: Ticket }) {
  return (
    <div className="stub">
      <Poster title={ticket.title} />
      <div>
        <h2>{ticket.title}</h2>
        <p>{dayOf(ticket.startsAt)}, {timeOf(ticket.startsAt)}<br />{ticket.venue}</p>
      </div>
      <p className="seat"><strong>{ticket.seat}</strong>No. {ticket.id}</p>
    </div>
  );
}
