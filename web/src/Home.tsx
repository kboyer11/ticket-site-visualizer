import { type FormEvent, useCallback, useState } from "react";
import { call, type EventSummary } from "./api";
import { Poster } from "./Poster";
import { tips } from "./tips";
import { dayOf, type Send, useLoad } from "./send";

export function Home({ send }: { send: Send }) {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [searched, setSearched] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(
    async (text: string, isCurrent: () => boolean = () => true) => {
      const query = text.trim();
      const found = await send(() => call<EventSummary[]>("GET", query ? `/events?q=${encodeURIComponent(query)}` : "/events"));
      if (found && isCurrent()) {
        setEvents(found);
        setSearched(query);
      }
    },
    [send],
  );
  useLoad((isCurrent) => void load("", isCurrent), [load]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    void load(search);
  }

  return (
    <>
      <form className="search" role="search" onSubmit={onSearch}>
        <input id="search" type="search" aria-label="Search events or venues" placeholder="Search events or venues" value={search} maxLength={50} onChange={(e) => setSearch(e.target.value)} />
        <button className="primary" data-tip={tips.search}>Search</button>
      </form>
      {searched && events && (
        <h1 className="results">{events.length ? `Results for “${searched}”` : `Nothing found for “${searched}”`}</h1>
      )}
      <ul className={searched ? "events" : "events featured"}>
        {events?.map((event) => (
          <li key={event.id}>
            <Poster title={event.title} />
            <div className="info">
              <h2>{event.title}</h2>
              <p>{dayOf(event.startsAt)}<br />{event.venue}</p>
              <a className="button" data-tip={tips.event} href={`#/events/${event.id}`} aria-label={`Tickets for ${event.title}, $${event.price}`}>Tickets ${event.price}</a>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
