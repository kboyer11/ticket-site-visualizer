-- Runs once, when the database volume is first created.

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, -- never the password itself
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE events (
  id        SERIAL PRIMARY KEY,
  title     TEXT NOT NULL,
  venue     TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  price     INTEGER NOT NULL -- whole dollars
);

CREATE TABLE seats (
  event_id INTEGER NOT NULL REFERENCES events(id),
  label    TEXT NOT NULL,
  PRIMARY KEY (event_id, label)
);

CREATE TABLE tickets (
  id         SERIAL PRIMARY KEY,
  event_id   INTEGER NOT NULL,
  seat       TEXT NOT NULL,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (event_id, seat) REFERENCES seats(event_id, label),
  UNIQUE (event_id, seat) -- one ticket per seat, whatever the code does
);
CREATE INDEX tickets_user ON tickets (user_id);

-- Tickets bought by the simulated crowd. Kept apart from real ones.
CREATE TABLE rush_tickets (
  run        TEXT NOT NULL,
  seat       TEXT NOT NULL,
  buyer      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (run, seat)
);

INSERT INTO events (title, venue, starts_at, price) VALUES
  ('Paper Lanterns', 'The Orchard Hall', '2027-03-12 20:00', 35),
  ('Midnight Brass Band', 'Quay Street Stage', '2027-03-19 21:00', 28),
  ('The Lighthouse Keeper', 'Alder Theatre', '2027-04-02 19:30', 42),
  ('Slow Comets', 'The Orchard Hall', '2027-04-17 20:00', 30),
  ('An Evening of Bad Magic', 'Alder Theatre', '2027-05-08 19:00', 24),
  ('Copper & Pine', 'Quay Street Stage', '2027-05-21 20:30', 32);

-- 5 rows (A-E) x 8 seats for every event.
INSERT INTO seats (event_id, label)
SELECT e.id, r || n
FROM events e, unnest(ARRAY['A', 'B', 'C', 'D', 'E']) AS r, generate_series(1, 8) AS n;

-- Another customer, so there are tickets that are not yours. "!" matches no password.
INSERT INTO users (username, password_hash) VALUES ('maya', '!');
INSERT INTO tickets (event_id, seat, user_id)
SELECT e.id, s, 1 FROM events e, unnest(ARRAY['A4', 'A5', 'C2']) AS s;
