import { useCallback, useState } from "react";
import { call, type EventDetails, type LoginKind } from "./api";
import { Poster } from "./Poster";
import { tips } from "./tips";
import { dayOf, type Send, timeOf, useLoad } from "./send";

export function EventPage({ id, kind, send }: { id: number; kind?: LoginKind; send: Send }) {
  const [event, setEvent] = useState<EventDetails | null>(null);
  const [seat, setSeat] = useState<string | null>(null);
  const [bought, setBought] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (quiet: boolean, isCurrent: () => boolean = () => true) => {
      const found = await send(() => call<EventDetails>("GET", `/events/${id}`), quiet);
      if (!found || !isCurrent()) return;
      setEvent(found);
      // Someone else may have taken the chosen seat in the meantime.
      setSeat((chosen) => (found.seats.some((s) => s.label === chosen && !s.taken) ? chosen : null));
    },
    [id, send],
  );
  useLoad((isCurrent) => void load(false, isCurrent), [load]);

  async function buy() {
    if (!seat) return;
    setBusy(true);
    setBought(null);
    const ticket = await send(() => call<{ id: number; seat: string }>("POST", `/events/${id}/tickets`, { seat }));
    if (ticket) setBought(ticket.seat);
    await load(true);
    setBusy(false);
  }

  if (!event) return null;
  return (
    <article className="event">
      <Poster title={event.title} />
      <h1>{event.title}</h1>
      <p className="when">{dayOf(event.startsAt)}, {timeOf(event.startsAt)}<br />{event.venue}</p>
      <div className="stage">Stage</div>
      <div className="seats" role="group" aria-label="Seats">
        {event.seats.map(({ label, taken }) => (
          <button
            key={label}
            type="button"
            disabled={taken}
            data-tip={taken ? undefined : tips.seat}
            aria-pressed={seat === label}
            aria-label={`Seat ${label}${taken ? ", taken" : ""}`}
            className={label === bought ? "mine" : ""}
            onClick={() => { setSeat(label); setBought(null); }}
          >
            {taken && label !== bought ? "×" : label}
          </button>
        ))}
      </div>
      <div className="checkout">
        {bought ? (
          <p role="status">Seat {bought} is yours. <a href="#/tickets" data-tip={kind && tips.myTickets(kind)}>See my tickets</a></p>
        ) : (
          <button type="button" className="primary" disabled={!seat || busy} data-tip={seat ? tips.buy(kind) : undefined} onClick={buy}>
            {seat ? `Buy seat ${seat} for $${event.price}` : "Choose a seat"}
          </button>
        )}
      </div>
    </article>
  );
}
