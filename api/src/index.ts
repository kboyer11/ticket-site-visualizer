import express, { type ErrorRequestHandler } from "express";
import { accounts } from "./accounts.js";
import { events } from "./events.js";
import { redis } from "./redis.js";
import { rush } from "./rush.js";
import { countRequests, followSwitch, servers } from "./servers.js";
import { readTrace, traceRequests } from "./trace.js";

const app = express();
app.set("trust proxy", "uniquelocal"); // the load balancer passes on the visitor's address
app.use(express.json({ limit: "10kb" }));

app.use(countRequests);
app.use(servers);

app.get("/traces/:id", async (req, res) => {
  const steps = await readTrace(req.params.id);
  if (!steps) {
    res.status(404).json({ error: "Trace not found" });
    return;
  }
  res.json(steps);
});

app.use(traceRequests);
app.use(accounts);
app.use(events);
app.use(rush);

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  // express.json() rejects a malformed or oversized body with a 4xx status.
  if (err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: "Invalid request" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
app.use(onError);

await redis.connect();
await followSwitch(app);
