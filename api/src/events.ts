import { Router } from "express";
import { isDuplicate, query } from "./db.js";
import { redis } from "./redis.js";
import { requireUser, userOf } from "./sessions.js";
import { record, timed } from "./trace.js";

export const events = Router();

const CACHE_SECONDS = 30;
const MAX_SEARCH = 50;

type EventRow = { id: number; title: string; venue: string; startsAt: string; price: number };
const EVENT_COLUMNS = `id, title, venue, starts_at AS "startsAt", price`;

const readId = (text: unknown) => (/^\d{1,9}$/.test(String(text)) ? Number(text) : null);

// The list changes rarely and everyone loads it, so it is worth caching.
events.get("/events", async (req, res) => {
  const search = String(req.query.q ?? "").trim().toLowerCase().slice(0, MAX_SEARCH);
  const key = `events:${search}`;

  const [cached, ms] = await timed(() => redis.get(key));
  record({ type: "cache.read", ok: cached !== null, ms, key, code: `GET ${key}` });
  if (cached) {
    res.json(JSON.parse(cached));
    return;
  }

  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await query<EventRow>(
    "events.read",
    `SELECT ${EVENT_COLUMNS}\n  FROM events\n WHERE title ILIKE $1 OR venue ILIKE $1\n ORDER BY starts_at`,
    [pattern],
  );
  const [, saveMs] = await timed(() => redis.set(key, JSON.stringify(rows), { EX: CACHE_SECONDS }));
  record({ type: "cache.saved", ok: true, ms: saveMs, key, count: rows.length, code: `SET ${key} … EX ${CACHE_SECONDS}` });
  res.json(rows);
});

events.get("/events/:id", async (req, res) => {
  const id = readId(req.params.id);
  const [event] = id
    ? await query<EventRow & { seats: { label: string; taken: boolean }[] }>(
        "event.read",
        `SELECT ${EVENT_COLUMNS},
  (SELECT json_agg(json_build_object('label', s.label, 'taken', t.id IS NOT NULL) ORDER BY s.label)
     FROM seats s
     LEFT JOIN tickets t ON t.event_id = s.event_id AND t.seat = s.label
    WHERE s.event_id = events.id) AS seats
  FROM events
 WHERE id = $1`,
        [id],
        ([row]) => ({ title: row?.title }),
      )
    : [];
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  res.json(event);
});

events.post("/events/:id/tickets", requireUser, async (req, res) => {
  const eventId = readId(req.params.id);
  const seat = req.body?.seat;
  const valid = eventId !== null && typeof seat === "string" && /^[A-E][1-8]$/.test(seat);
  record({ type: "input.checked", ok: valid, problem: valid ? undefined : "That seat does not exist" });
  if (!valid) {
    res.status(400).json({ error: "That seat does not exist" });
    return;
  }

  // The buyer comes from the session, never from the request, so nobody can buy as someone else.
  const user = userOf(res);
  try {
    const [ticket] = await query<{ id: number }>(
      "ticket.saved",
      "INSERT INTO tickets (event_id, seat, user_id)\nVALUES ($1, $2, $3)\nRETURNING id",
      [eventId, seat, user.id],
      ([row]) => ({ id: row.id }),
      { seat, username: user.username },
    );
    res.status(201).json({ id: ticket.id, seat });
  } catch (err) {
    if (isDuplicate(err)) {
      res.status(409).json({ error: `Seat ${seat} was just taken` });
    } else if ((err as { code?: string }).code === "23503") {
      res.status(404).json({ error: "Event not found" });
    } else {
      throw err;
    }
  }
});

type TicketRow = { id: number; seat: string; title: string; venue: string; startsAt: string };
const TICKET_QUERY = `SELECT t.id, t.seat, e.title, e.venue, e.starts_at AS "startsAt", t.user_id AS "userId"
  FROM tickets t
  JOIN events e ON e.id = t.event_id`;

events.get("/tickets", requireUser, async (_req, res) => {
  const user = userOf(res);
  const rows = await query<TicketRow>(
    "tickets.read",
    `${TICKET_QUERY}\n WHERE t.user_id = $1\n ORDER BY t.id DESC`,
    [user.id],
    () => ({ username: user.username }),
  );
  res.json(rows);
});

events.get("/tickets/:id", requireUser, async (req, res) => {
  const user = userOf(res);
  const id = readId(req.params.id);
  const [ticket] = id
    ? await query<TicketRow & { userId: number }>("ticket.read", `${TICKET_QUERY}\n WHERE t.id = $1`, [id], () => ({ id }))
    : [];
  // Being logged in is not enough: the ticket must belong to this user.
  const allowed = ticket?.userId === user.id;
  record({ type: "owner.checked", ok: allowed, username: user.username, id });
  if (!allowed) {
    // The same answer as for a missing ticket, so it doesn't reveal which ones exist.
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  res.json(ticket);
});
