# Software Architecture, Live

A ticket site on the left. On the right, what each click really does on the servers.

## Run it

Needs Docker.

```sh
docker compose up --build
```

Open http://localhost:5180

## Try

- **Sign up:** the password is hashed, and only the hash is saved.
- **Search twice:** the second answer comes from the cache.
- **Buy a seat:** the server reads who you are from your cookie.
- **Open someone else's ticket:** refused.
- **Simulate a rush:** 1,000 buyers, 40 seats, none sold twice.
- **Stop a copy of the API:** the other two take over its work.
- **Switch to JWT:** the Redis lookup disappears. Log out, then try the old cookie.

Hover over anything to see what a click would do. **Explain more** adds how each step works, and why.

Step through any click with the ← → keys.

## What's inside

- React site
- Nginx load balancer
- The API: the site's own Express program. It checks logins, finds events, and sells tickets. Three identical copies share the work.
- Redis for sessions and caching
- PostgreSQL for users and tickets

## Checks

```sh
docker compose exec api-1 npm test
docker compose exec api-1 npm run typecheck
docker compose exec web npm run typecheck
```

To clear all data: `docker compose down -v`
